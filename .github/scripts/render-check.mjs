// Launches a packaged app with a DevTools port and fails unless its window renders: the title is ShanFlow, the
// page has buttons, and no uncaught error was thrown.
// Usage: node render-check.mjs <app executable>
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const exe = process.argv[2]
const PORT = 9333
const TITLE = 'ShanFlow'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// A fresh profile, as a new user has: never the machine's real one.
const profile = mkdtempSync(join(tmpdir(), 'render-check-'))
// A mock keychain: a signed build must not stop on a prompt for the machine's real keychain items.
const flags = [`--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, ...(process.platform === 'darwin' ? ['--use-mock-keychain'] : [])]
const app = spawn(exe, flags, { stdio: ['ignore', 'pipe', 'pipe'] })
const output = []
for (const s of [app.stdout, app.stderr]) s.on('data', (d) => output.push(String(d)))
app.on('exit', (code) => output.push(`[app exited with ${code}]`))

function quit() {
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(app.pid), '/T', '/F'], { stdio: 'ignore' })
    } catch {}
  } else app.kill('SIGKILL')
}

function fail(message) {
  console.error(message)
  console.error('app output (last 40 lines):\n' + output.join('').split('\n').slice(-40).join('\n'))
  quit()
  process.exit(1)
}

async function pageTarget() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
      const page = list.find((t) => t.type === 'page' && !t.url.startsWith('devtools://') && t.webSocketDebuggerUrl)
      if (page) return page
    } catch {}
    await sleep(1000)
  }
  fail(`no page on the DevTools port after 60 s`)
}

function connect(url) {
  const ws = new WebSocket(url)
  let id = 0
  const pending = new Map()
  const errors = []
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg)
      pending.delete(msg.id)
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails
      errors.push(String(d.exception?.description ?? d.text).slice(0, 300))
    }
  })
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      pending.set(++id, resolve)
      ws.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value
  return new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve({ send, evaluate, errors, close: () => ws.close() }))
    ws.addEventListener('error', reject)
  })
}

const target = await pageTarget()
const page = await connect(target.webSocketDebuggerUrl)
await page.send('Runtime.enable')

let rendered = false
for (let i = 0; i < 60 && !rendered; i++) {
  rendered = await page.evaluate(`document.querySelector('#root > *') !== null`)
  if (!rendered) await sleep(1000)
}
if (!rendered) fail(`nothing rendered in #root after 60 s (${target.url})`)
await sleep(4000)

const seen = await page.evaluate(`({ title: document.title, buttons: document.querySelectorAll('button').length })`)
page.close()
quit()
const result = { ...seen, errors: page.errors }
console.log(JSON.stringify(result))
if (seen.title !== TITLE || seen.buttons === 0 || page.errors.length) fail('the app did not render as expected')
process.exit(0)
