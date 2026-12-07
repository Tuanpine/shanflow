// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerAppWarning, ComputerPermission } from '@shared/protocol'

export interface ScreenPoint {
  x: number
  y: number
}

export interface ScreenShot {
  data: string
  mimeType: 'image/png' | 'image/jpeg'
  width: number
  height: number
}

export interface RunningApp {
  id: string
  name: string
  pid: number
}

export type MouseButton = 'left' | 'right' | 'middle'

export interface ComputerDesktop {
  readonly platform: 'darwin' | 'win32'
  missingPermissions(): ComputerPermission[]
  openPermissionPane(permission: ComputerPermission): Promise<void>
  warningOf(app: RunningApp): ComputerAppWarning | undefined
  screenshot(): Promise<ScreenShot>
  apps(): Promise<RunningApp[]>
  openApp(nameOrId: string): Promise<RunningApp | undefined>
  frontmost(): Promise<RunningApp | undefined>
  appAt(point: ScreenPoint): Promise<RunningApp | undefined>
  click(point: ScreenPoint, button: MouseButton, count: 1 | 2 | 3): Promise<void>
  move(point: ScreenPoint): Promise<void>
  drag(from: ScreenPoint, to: ScreenPoint): Promise<void>
  scroll(point: ScreenPoint, dx: number, dy: number): Promise<void>
  type(text: string): Promise<void>
  key(combo: string): Promise<void>
  close(): void
}
