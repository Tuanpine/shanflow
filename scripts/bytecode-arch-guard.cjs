// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const { existsSync } = require('fs')
const { join } = require('path')

const ARCH_NAMES = { 0: 'ia32', 1: 'x64', 2: 'armv7l', 3: 'arm64', 4: 'universal' }

const BYTECODE = join(__dirname, '..', 'out', 'main', 'index.cjsc')

function archProblem(targetArch, hostArch) {
  if (targetArch === hostArch) return null
  return (
    `Refusing to pack ${targetArch} on a ${hostArch} host: out/main/index.cjsc is V8 bytecode built ` +
    `by this host's Electron, so the packed app would fail at launch with cachedDataRejected and has ` +
    `no JS to fall back on. Build each arch on that arch (a universal build needs both). ` +
    `See documents/engineering/adr/0082-main-entry-ships-as-v8-bytecode.md.`
  )
}

async function beforePack(context) {
  if (!existsSync(BYTECODE)) return
  const problem = archProblem(ARCH_NAMES[context.arch] || String(context.arch), process.arch)
  if (problem) throw new Error(problem)
}

module.exports = { ARCH_NAMES, archProblem, beforePack }
