// Publishes one release: uploads both installers to the downloads bucket (never over an existing file), checks them
// back, points the update feeds and the release manifest at them, redeploys the site and checks the live download
// links.
// Usage: node publish.mjs <mac dir> <win dir> [--dry-run]
// Env: VERSION, COMMIT; CLOUDFLARE_API_TOKEN (an R2 token: Object Read & Write on the bucket), CLOUDFLARE_ACCOUNT_ID;
// SITE_TOKEN (site repo: read + run workflows); UPDATE_SIGNING_KEY (Ed25519 private key, PEM) signs the Windows
// update feed, which is skipped without it.
// Each dir holds one installer and its SHA256.txt. The mac dir may also hold the update zip, and SIGNED when the build
// was signed. With no Mac installer (the Mac build never got a runner), Windows ships alone and the Mac download, feed
// and manifest entry stay as they are. So does the manifest's version: the update server offers that one version to
// every OS, and a Mac app told of a version its feed doesn't have would offer an update it can't install.
// --dry-run does every read and check, and writes nothing.
import { execFileSync } from 'node:child_process'
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const dry = args.includes('--dry-run')
const [macDir, winDir] = args.filter((a) => !a.startsWith('--'))
const { VERSION, COMMIT, SITE_TOKEN } = process.env

const DL = 'https://downloads.shanflow.dev'
const BUCKET = 'shanflow-downloads'
const SITE_REPO = 'maihuuloi/shanflow_product_site'
const PREFIX = `eap/${VERSION}-${COMMIT}`
const MAX_UPLOAD = 4.9 * 1024 ** 3 // one S3 PUT takes at most 5 GiB
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// The app accepts a Windows update only with a signature from this key's private half.
const UPDATE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAvtoqxEhX/gwtG3PyNYP73ZdxkGFVoFJldCa4JSAtG3A=
-----END PUBLIC KEY-----
`

function die(message) {
  console.error(`publish: ${message}`)
  process.exit(1)
}

// eap/latest-mac.yml, which electron-updater's generic provider reads. The zip's URL is absolute because the zip sits
// in the release's own folder, not beside the feed.
export function macFeed({ version, url, sha512, size, releaseDate }) {
  const q = JSON.stringify
  return [
    `version: ${q(version)}`,
    'files:',
    `  - url: ${q(url)}`,
    `    sha512: ${q(sha512)}`,
    `    size: ${size}`,
    `path: ${q(url)}`,
    `sha512: ${q(sha512)}`,
    `releaseDate: ${q(releaseDate)}`
  ].join('\n') + '\n'
}

// eap/latest.yml, read by the Windows app: the Mac feed plus our signature, since the installer has no Authenticode one.
export function winFeed({ signature, ...rest }) {
  return macFeed(rest) + `shanflowSignature: ${JSON.stringify(signature)}\n`
}

const updateMessage = (version, sha512) => Buffer.from(`shanflow-update-v1:${version}:${sha512}`)

// sha512: base64 SHA-512 of the installer, as in the feed. Returns the base64 Ed25519 signature.
export function signUpdate(privateKeyPem, version, sha512) {
  return sign(null, updateMessage(version, sha512), createPrivateKey(privateKeyPem)).toString('base64')
}

const spki = (key) => createPublicKey(key).export({ type: 'spki', format: 'der' })

function hashed(dir, name) {
  const path = join(dir, name)
  const data = readFileSync(path)
  const digest = (algorithm, encoding) => createHash(algorithm).update(data).digest(encoding)
  return { name, path, bytes: data.length, sha256: digest('sha256', 'hex'), sha512: digest('sha512', 'base64') }
}

// Squirrel.Mac installs only an update signed by the running app's team, so only a signed build feeds it.
function updateZip(dir) {
  const name = readdirSync(dir).find((f) => f.endsWith('-mac.zip'))
  if (!name) return console.log(`no Mac update zip in ${dir}: the update feed stays as it is`)
  if (!existsSync(join(dir, 'SIGNED'))) return console.log(`${name} is from an unsigned build: the update feed stays as it is`)
  return hashed(dir, name)
}

function installer(dir, pattern) {
  const name = readdirSync(dir).find((f) => pattern.test(f))
  if (!name) die(`no installer matching ${pattern} in ${dir}`)
  const listed = readFileSync(join(dir, 'SHA256.txt'), 'utf8').split(/\s+/)[0]
  const file = hashed(dir, name)
  if (file.sha256 !== listed) die(`${name} does not match its SHA256.txt`)
  return file
}

async function site(path) {
  const res = await fetch(`https://api.github.com/repos/${SITE_REPO}/${path}`, {
    headers: { authorization: `Bearer ${SITE_TOKEN}`, accept: 'application/vnd.github.raw+json' }
  })
  if (!res.ok) die(`site repo ${path}: ${res.status}`)
  return res
}
const siteJson = async (file) => (await site(`contents/${file}?ref=main`)).json()

const manifestUrl = () => `${DL}/eap/release.json?t=${Date.now()}`
async function fetchText(url) {
  const res = await fetch(url, { cache: 'no-store' })
  return res.ok ? res.text() : ''
}
async function manifest() {
  const res = await fetch(manifestUrl(), { cache: 'no-store' })
  if (!res.ok) die(`could not read the release manifest: ${res.status}`)
  return res.json()
}

// Uploads go through R2's S3 API, which takes a token scoped to the one bucket (wrangler's object API does not).
// The S3 key pair comes from the token: its ID, and the SHA-256 of its value.
let s3
async function s3Credentials() {
  if (s3) return s3
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/tokens/verify`, {
    headers: { authorization: `Bearer ${token}` }
  })
  const body = await res.json()
  if (!body.success || body.result?.status !== 'active') die('the Cloudflare token does not verify')
  const secret = createHash('sha256').update(token).digest('hex')
  if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${secret}`)
  s3 = { id: body.result.id, secret, endpoint: `https://${account}.r2.cloudflarestorage.com/${BUCKET}` }
  return s3
}

async function upload(key, file, contentType, cacheControl) {
  const { id, secret, endpoint } = await s3Credentials()
  const headers = ['-H', `content-type: ${contentType}`, ...(cacheControl ? ['-H', `cache-control: ${cacheControl}`] : [])]
  execFileSync(
    'curl',
    ['-sS', '--fail-with-body', '--retry', '3', '--aws-sigv4', 'aws:amz:auto:s3', '--user', `${id}:${secret}`, ...headers, '-T', file, `${endpoint}/${key}`],
    { stdio: ['ignore', 'inherit', 'inherit'] }
  )
  console.log(`uploaded ${key}`)
}

async function putOnce(file, contentType) {
  const url = `${DL}/${PREFIX}/${file.name}`
  const head = await fetch(url, { method: 'HEAD' })
  if (head.status === 200) {
    const theirs = Number(head.headers.get('content-length'))
    if (theirs !== file.bytes)
      die(`${url} exists with another size (${theirs}, local ${file.bytes}). Never overwrite an installer: the edge caches it for 4 hours`)
    console.log(`already uploaded: ${url}`)
  } else if (head.status === 404) {
    if (file.bytes > MAX_UPLOAD) die(`${file.name} is over the 5 GiB upload limit`)
    if (dry) return console.log(`would upload ${file.name} to ${url}`)
    await upload(`${PREFIX}/${file.name}`, file.path, contentType)
  } else die(`${url} answered ${head.status}`)
  const back = createHash('sha256').update(Buffer.from(await (await fetch(url)).arrayBuffer())).digest('hex')
  if (back !== file.sha256) die(`the download of ${url} does not match its checksum`)
  console.log(`verified: ${url}`)
}

async function live(os) {
  const from = `https://shanflow.dev/download/${os}`
  const to = (await fetch(from, { redirect: 'manual' })).headers.get('location')
  return to && new URL(to, from).href
}

// Where /download/<os> should lead: the installer, or /download/ while the site pauses that OS.
async function wanted(paused, os, file) {
  return paused.includes(os) ? 'https://shanflow.dev/download/' : `${DL}/${PREFIX}/${file.name}`
}

async function runSiteDeploy() {
  const started = new Date(Date.now() - 5000).toISOString()
  const res = await fetch(`https://api.github.com/repos/${SITE_REPO}/actions/workflows/site-ci.yml/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${SITE_TOKEN}`, accept: 'application/vnd.github+json' },
    body: JSON.stringify({ ref: 'main' })
  })
  if (res.status !== 204) die(`could not start site-ci: ${res.status}`)
  let run
  for (let i = 0; i < 30 && !run; i++) {
    await sleep(5000)
    const runs = await (await site(`actions/workflows/site-ci.yml/runs?event=workflow_dispatch&created=>=${started}`)).json()
    run = runs.workflow_runs?.[0]
  }
  if (!run) die('site-ci did not start')
  console.log(`site-ci run ${run.html_url}`)
  for (let i = 0; i < 120; i++) {
    const r = await (await site(`actions/runs/${run.id}`)).json()
    if (r.status === 'completed') {
      if (r.conclusion !== 'success') die(`site-ci run ${run.id} ended ${r.conclusion}`)
      return
    }
    await sleep(15000)
  }
  die(`site-ci run ${run.id} did not finish in 30 minutes`)
}

// Feeds are written before the manifest: an app hears of a new version from the update check, then asks its feed.
async function writeFeed(name, url, feed) {
  const feedUrl = () => `${DL}/eap/${name}?t=${Date.now()}`
  if ((await fetchText(feedUrl())).includes(url)) return console.log(`eap/${name} already points at ${PREFIX}`)
  if (dry) return console.log(`would write eap/${name}:\n` + feed)
  const file = join(mkdtempSync(join(tmpdir(), 'feed-')), name)
  writeFileSync(file, feed)
  await upload(`eap/${name}`, file, 'text/yaml', 'max-age=60')
  let updated = false
  for (let i = 0; i < 30 && !updated; i++) {
    updated = (await fetchText(feedUrl())).includes(url)
    if (!updated) await sleep(6000)
  }
  if (!updated) die(`${DL}/eap/${name} still serves the old feed`)
  console.log(`eap/${name} updated`)
}

async function publishMacFeed(zip) {
  console.log('\n== Mac update feed')
  if (!zip) return
  await putOnce(zip, 'application/zip')
  const url = `${DL}/${PREFIX}/${zip.name}`
  await writeFeed('latest-mac.yml', url, macFeed({ version: VERSION, url, sha512: zip.sha512, size: zip.bytes, releaseDate: new Date().toISOString() }))
}

// The installer must already be uploaded and verified. A feed signed by any other key would reach every Windows app
// and be refused by all of them, so the key must be the one the apps carry.
async function publishWinFeed(win) {
  console.log('\n== Windows update feed')
  const key = process.env.UPDATE_SIGNING_KEY
  if (!key) {
    const warn = process.env.GITHUB_ACTIONS ? '::warning::' : 'WARNING: '
    return console.log(`${warn}UPDATE_SIGNING_KEY is not set: eap/latest.yml stays as it is, and Windows apps keep the download link`)
  }
  let trusted
  try {
    trusted = spki(key).equals(spki(UPDATE_PUBLIC_KEY))
  } catch {
    die('UPDATE_SIGNING_KEY is not a valid private key')
  }
  if (!trusted) die('UPDATE_SIGNING_KEY is not the key the app trusts (UPDATE_PUBLIC_KEY)')
  const signature = signUpdate(key, VERSION, win.sha512)
  if (!verify(null, updateMessage(VERSION, win.sha512), UPDATE_PUBLIC_KEY, Buffer.from(signature, 'base64')))
    die('the Windows update signature does not verify')
  console.log('signed and verified with the update key')
  const url = `${DL}/${PREFIX}/${win.name}`
  const feed = winFeed({ version: VERSION, url, sha512: win.sha512, size: win.bytes, releaseDate: new Date().toISOString(), signature })
  await writeFeed('latest.yml', url, feed)
}

async function main() {
  if (!macDir || !winDir || !VERSION || !COMMIT) die('usage: VERSION=… COMMIT=… node publish.mjs <mac dir> <win dir> [--dry-run]')
  if (!SITE_TOKEN) die('SITE_TOKEN is not set')
  if (!dry && !(process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_ACCOUNT_ID)) die('the Cloudflare credentials are not set')

  const hasMac = existsSync(macDir) && readdirSync(macDir).some((f) => f.endsWith('.dmg'))
  const mac = hasMac ? installer(macDir, /\.dmg$/) : null
  const win = installer(winDir, /\.exe$/)
  const zip = hasMac ? updateZip(macDir) : undefined
  console.log(`ShanFlow ${VERSION} (${COMMIT})${dry ? ', dry run' : ''}`)
  if (!mac) console.log('no Mac build: Windows ships alone; the Mac download and update feed stay as they are')
  for (const f of [mac, win, zip].filter(Boolean)) console.log(`  ${f.name}  ${f.bytes} bytes  ${f.sha256}`)

  const old = await manifest()
  if (old.version === VERSION && !JSON.stringify(old).includes(`${PREFIX}/`))
    die(`${VERSION} is already live from another build; a new build needs a new version`)

  const changelog = await siteJson('site/data/changelog.json')
  if (!changelog.some((e) => e.version === VERSION))
    die(`no changelog entry for ${VERSION} on the site repo's main: add it to site/data/changelog.json (anchor v${VERSION.replaceAll('.', '-')})`)
  console.log(`changelog has ${VERSION}`)

  console.log(`\n== Upload to ${DL}/${PREFIX}/`)
  if (mac) await putOnce(mac, 'application/x-apple-diskimage')
  await putOnce(win, 'application/vnd.microsoft.portable-executable')

  await publishMacFeed(zip)
  await publishWinFeed(win)

  console.log('\n== Release manifest')
  const next = structuredClone(old)
  for (const [key, f] of [['mac', mac], ['win', win]].filter(([, f]) => f))
    Object.assign(next.files[key], { file: f.name, url: `${DL}/${PREFIX}/${f.name}`, bytes: f.bytes, sha256: f.sha256 })
  if (mac && next.version !== VERSION)
    Object.assign(next, { version: VERSION, notesAnchor: `v${VERSION.replaceAll('.', '-')}`, date: new Date().toISOString().slice(0, 10) })
  if (JSON.stringify(next) === JSON.stringify(old)) console.log(`the manifest already points at ${PREFIX}`)
  else if (dry) console.log('would write the manifest:\n' + JSON.stringify(next, null, 2))
  else {
    const file = join(mkdtempSync(join(tmpdir(), 'manifest-')), 'release.json')
    writeFileSync(file, JSON.stringify(next, null, 2) + '\n')
    await upload('eap/release.json', file, 'application/json', 'max-age=60')
    let served = false
    for (let i = 0; i < 30 && !served; i++) {
      served = JSON.stringify(await manifest()).includes(`${PREFIX}/`)
      if (!served) await sleep(6000)
    }
    if (!served) die(`${DL}/eap/release.json still serves the old manifest`)
    console.log('manifest updated')
  }

  console.log('\n== Site')
  const paused = (await siteJson('site/data/site.json')).build?.paused ?? []
  const want = { mac: mac ? await wanted(paused, 'mac', mac) : await live('mac'), win: await wanted(paused, 'win', win) }
  const linked = async () => (await live('mac')) === want.mac && (await live('win')) === want.win
  if (await linked()) console.log(`shanflow.dev already links to ${PREFIX}`)
  else if (dry) console.log(`would run site-ci; the links would become ${want.mac} and ${want.win}`)
  else {
    await runSiteDeploy()
    if (!(await linked())) die(`shanflow.dev still links elsewhere: ${await live('mac')} ${await live('win')}`)
  }
  console.log(`live: ${await live('mac')}`)
  console.log(`live: ${await live('win')}`)
  if (paused.length) console.log(`paused on the site: ${paused.join(', ')}`)
}

if (import.meta.main) await main()
