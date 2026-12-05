// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ipcRenderer } from 'electron'
import { CHANNELS, type BridgeFn, type CommandName } from '@shared/protocol'

export function command<N extends CommandName>(name: N): BridgeFn<N> {
  return ((...args: unknown[]) => ipcRenderer.invoke(CHANNELS.invoke, name, args)) as BridgeFn<N>
}
