// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ipcRenderer } from 'electron'
import { CHANNELS, type TasksWindowApi, type ToolPush, type ToolWindowsApi } from '@shared/protocol'
import { command } from './command'

export const toolWindowBridge: ToolWindowsApi & TasksWindowApi = {
  placeTool: command('placeTool'),
  pressToolWindow: command('pressToolWindow'),
  toMainWindow: command('toMainWindow'),
  getToolWindows: command('getToolWindows'),
  toolWindowReady: command('toolWindowReady'),
  openTaskInWindow: command('openTaskInWindow'),
  seedTasksWindow: command('seedTasksWindow'),

  onToolPush: (handler: (push: ToolPush) => void) => {
    const listener = (_e: unknown, push: ToolPush): void => handler(push)
    ipcRenderer.on(CHANNELS.toolPush, listener)
    return () => void ipcRenderer.removeListener(CHANNELS.toolPush, listener)
  }
}
