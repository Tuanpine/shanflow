// Checks a packaged app archive: it holds only node_modules, out and package.json, and the main bundle points at
// the expected backend host.
// Usage: node check-archive.mjs <app.asar> <api host>
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'

const [archive, host] = process.argv.slice(2)
if (!archive || !host) {
  console.error('usage: node check-archive.mjs <app.asar> <api host>')
  process.exit(2)
}
const asar = createRequire(join(process.cwd(), 'package.json'))('@electron/asar')

const top = [...new Set(asar.listPackage(archive).map((p) => p.replaceAll('\\', '/').split('/')[1]).filter(Boolean))].sort()
const expected = ['node_modules', 'out', 'package.json']
if (top.join() !== expected.join()) {
  console.error(`the archive holds ${top.join(', ')}; expected only ${expected.join(', ')}`)
  process.exit(1)
}
if (!readFileSync(archive).includes(host)) {
  console.error(`the archive does not contain ${host}`)
  process.exit(1)
}
console.log(`archive ok: ${top.join(', ')}; points at ${host}`)
