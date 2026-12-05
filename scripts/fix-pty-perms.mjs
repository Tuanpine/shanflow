// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { chmodSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const prebuilds = join(process.cwd(), 'node_modules', 'node-pty', 'prebuilds')
if (existsSync(prebuilds)) {
  for (const entry of readdirSync(prebuilds)) {
    const helper = join(prebuilds, entry, 'spawn-helper')
    try {
      if (existsSync(helper) && statSync(helper).isFile()) {
        chmodSync(helper, 0o755)
        console.log(`fix-pty-perms: chmod +x ${helper}`)
      }
    } catch (e) {
      console.warn(`fix-pty-perms: could not chmod ${helper}: ${e?.message ?? e}`)
    }
  }
}
