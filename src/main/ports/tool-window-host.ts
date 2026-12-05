// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ToolPush, ToolScope, ToolWindowTool } from '@shared/protocol'

export interface ToolWindowFrame {
  x: number
  y: number
  width: number
  height: number
}

export interface ToolWindowOpenRequest {
  tool: ToolWindowTool
  page: string
  width: number
  height: number
  savedFrame: ToolWindowFrame | undefined
}

export interface ToolWindowHandle {
  readonly id: number
  raise(): void
  close(): void
  push(push: ToolPush): void
}

export interface ToolWindowEnd {
  closing(): void
  closed(frame: ToolWindowFrame): void
}

export interface ToolWindowHost {
  open(request: ToolWindowOpenRequest, end: ToolWindowEnd): ToolWindowHandle
  lostFocusToMain(): number | null
}

export interface ToolWindowFrameStore {
  frameOf(tool: ToolWindowTool): ToolWindowFrame | undefined
  saveFrame(tool: ToolWindowTool, frame: ToolWindowFrame): void
}

export interface ToolWindowHooks {
  refusal?(scopes: ToolScope[]): string | undefined
  opened?(windowId: number, scope: ToolScope, push: (push: ToolPush) => void): void
  closing?(scope: ToolScope): void
}

export interface ToolWindowPorts {
  host: ToolWindowHost
  frames: ToolWindowFrameStore
  hooks: Partial<Record<ToolWindowTool, ToolWindowHooks>>
}
