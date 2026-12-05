// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const vm = require('vm')
const v8 = require('v8')
const fs = require('fs')
const { wrap } = require('module')

v8.setFlagsFromString('--no-lazy')
v8.setFlagsFromString('--no-flush-bytecode')

try {
  const code = fs.readFileSync(process.env.BYTECODE_IN, 'utf8')
  const script = new vm.Script(wrap(code), { produceCachedData: true })
  const cache = script.createCachedData()
  if (!cache || cache.length === 0) throw new Error('V8 produced an empty code cache')
  fs.writeFileSync(process.env.BYTECODE_OUT, cache)
  process.stdout.write(`${cache.length}\n`)
  process.exit(0)
} catch (error) {
  process.stderr.write(`bytecode compile failed: ${error.stack || error.message}\n`)
  process.exit(1)
}
