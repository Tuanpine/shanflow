// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { GitCommit } from './changes'
import type { BrowserMarksAct } from './browser-annotate'
import type { BrowserWindowPush } from './browser-window'
import type { TasksWindowPush } from './tasks-window'
import type { TerminalItemRef, TerminalWindowPush } from './terminal-window'

export type ToolWindowTool = 'files' | 'changes' | 'terminal' | 'browser' | 'tasks'

export type Placement = 'popover' | 'float' | 'dock' | 'full' | 'window'

export type InAppPlacement = 'float' | 'dock' | 'full'

export type ToolScope =
  | { kind: 'project'; projectId: string; sessionId: string; focus?: TerminalItemRef }
  | { kind: 'session'; sessionId: string }

export interface ToolWindowState {
  tool: ToolWindowTool
  scope: ToolScope
}

export type PlaceToolResult = { ok: true } | { ok: false; reason: string }

export type ToolAct =
  | { kind: 'quote'; sessionId: string; text: string }
  | { kind: 'aside'; sessionId: string; text: string }
  | { kind: 'edit-run'; sessionId: string; runId: string }
  | BrowserMarksAct
  | { kind: 'redirect'; sessionId: string; taskId: string }
  | { kind: 'tasks-open'; sessionId: string; stack: string[] }
  | { kind: 'stop-turn'; sessionId: string }
  | { kind: 'open-settings'; projectId: string; section: 'browserproj' }
  | { kind: 'file-commit'; path: string; commit: GitCommit }

export type ToolWindowsEvent =
  | { type: 'toolWindows.changed'; windows: ToolWindowState[]; placed?: ToolPlaced }
  | { type: 'toolWindows.act'; act: ToolAct }

export interface ToolPlaced {
  tool: ToolWindowTool
  scope: ToolScope
  placement?: InAppPlacement
}

export type ToolPush =
  | { tool: ToolWindowTool; kind: 'bound'; scope: ToolScope }
  | TerminalWindowPush
  | BrowserWindowPush
  | TasksWindowPush

export interface ToolWindowsApi {
  placeTool(tool: ToolWindowTool, scope: ToolScope, placement: Placement): Promise<PlaceToolResult>
  pressToolWindow(tool: ToolWindowTool, back?: InAppPlacement): Promise<'raised' | 'returned'>
  toMainWindow(act: ToolAct): Promise<void>
  getToolWindows(): Promise<ToolWindowState[]>
  toolWindowReady(): Promise<void>
  onToolPush(handler: (push: ToolPush) => void): () => void
}
