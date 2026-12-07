// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export function codexLoginStamp(): string {
  try {
    return String(statSync(join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'auth.json')).mtimeMs)
  } catch {
    return 'none'
  }
}
