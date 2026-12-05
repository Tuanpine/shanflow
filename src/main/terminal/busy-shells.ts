// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalEntry } from './terminal-manager'

export interface BusyShell {
  terminalId: string
  owner: string
  name: string
  command?: string
}

export function busyShells(terminals: ReadonlyMap<string, TerminalEntry>): Promise<BusyShell[]> {
  const busy = [...terminals].filter(([, e]) => !e.exit && e.busy)
  return Promise.all(
    busy.map(async ([terminalId, e]) => {
      const command = e.marks.tracked ? e.marks.command : await e.pty.foregroundCommand()
      return { terminalId, owner: e.sessionId, name: e.name, ...(command && { command }) }
    })
  )
}
