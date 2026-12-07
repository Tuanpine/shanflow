// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createRequire } from 'module'

const PTY_HELPER = 'conpty_console_list_agent'

export const ptyHelperPath = (argv: readonly string[]): string | undefined => argv.find((a) => a.includes(PTY_HELPER))

export function runPtyHelper(path: string, load: (path: string) => unknown, exit: (code: number) => void): void {
  try {
    load(path)
  } catch {
  }
  exit(0)
}

export const loadModule = (path: string): unknown => createRequire(__filename)(path)
