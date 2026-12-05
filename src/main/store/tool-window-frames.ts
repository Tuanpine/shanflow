// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'path'
import type { ToolWindowTool } from '@shared/protocol'
import type { ToolWindowFrame, ToolWindowFrameStore } from '../ports'
import { atomicWriteSync, loadJsonFileSync } from '../platform/atomic-write'

type Frames = Partial<Record<ToolWindowTool, ToolWindowFrame>>

export class JsonToolWindowFrames implements ToolWindowFrameStore {
  private readonly path: string
  private readonly frames: Frames

  public constructor(userDataDir: string) {
    this.path = join(userDataDir, 'tool-window-frames.json')
    const loaded = loadJsonFileSync<Frames>(this.path)
    this.frames = loaded.present ? loaded.value : {}
  }

  public frameOf(tool: ToolWindowTool): ToolWindowFrame | undefined {
    return this.frames[tool]
  }

  public saveFrame(tool: ToolWindowTool, frame: ToolWindowFrame): void {
    const { x, y, width, height } = frame
    this.frames[tool] = { x, y, width, height }
    atomicWriteSync(this.path, JSON.stringify(this.frames, null, 2))
  }
}
