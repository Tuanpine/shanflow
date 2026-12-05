// Writes SHA256.txt beside a file, in the `shasum -a 256` format.
// Usage: node checksum.mjs <file>
import { createHash } from 'node:crypto'
import { createReadStream, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const file = process.argv[2]
const hash = createHash('sha256')
for await (const chunk of createReadStream(file)) hash.update(chunk)
const line = `${hash.digest('hex')}  ${basename(file)}\n`
writeFileSync(join(dirname(file), 'SHA256.txt'), line)
process.stdout.write(line)
