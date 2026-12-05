// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Query, PermissionMode as SdkPermissionMode } from '@anthropic-ai/claude-agent-sdk'
import type { ModelId, PermissionMode, ThinkingMode } from '@shared/protocol'
import type { PushPromptParams, StartTurnParams } from '../types'
import { logger } from '../../platform/logger'

const tlog = logger('agent/turn')

const LIVE_EFFORT: Record<ThinkingMode, 'low' | 'medium' | 'high' | 'xhigh'> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  extra: 'xhigh',
  max: 'high',
  ultra: 'xhigh'
}

export const DEFAULT_STYLE = 'default'

type FlagPatch = Parameters<Query['applyFlagSettings']>[0]
type FlagState = { style: string; fast: boolean; dirs: string }
type FlagParams = Pick<PushPromptParams, 'outputStyle' | 'fastMode' | 'extraDirs'>

export type SpawnSettings = Pick<
  StartTurnParams,
  'sessionId' | 'model' | 'permissionMode' | 'outputStyle' | 'fastMode' | 'extraDirs'
>

const key = (dirs: string[]): string => JSON.stringify(dirs)

function dirsFlag(dirs: string[]): { permissions: { additionalDirectories: string[] } } {
  return { permissions: { additionalDirectories: dirs } }
}

export class LiveSettings {
  private flags: FlagState
  private mode: PermissionMode
  private requested: ModelId
  private readonly tag: string

  public constructor(
    private readonly handle: () => Query | undefined,
    private readonly spawn: SpawnSettings
  ) {
    this.flags = { style: spawn.outputStyle || DEFAULT_STYLE, fast: spawn.fastMode === true, dirs: key([]) }
    this.mode = spawn.permissionMode
    this.requested = spawn.model
    this.tag = spawn.sessionId.slice(0, 8)
  }

  public permissionMode(): PermissionMode {
    return this.mode
  }

  public model(): ModelId {
    return this.requested
  }

  public seedDirs(): void {
    if (this.spawn.extraDirs?.length) void this.applyFlags({ extraDirs: this.spawn.extraDirs })
  }

  public async applyFlags(p: FlagParams): Promise<void> {
    const handle = this.handle()
    if (!handle) return
    const was = this.flags
    const next: FlagState = {
      style: p.outputStyle === undefined ? was.style : p.outputStyle || DEFAULT_STYLE,
      fast: p.fastMode ?? was.fast,
      dirs: p.extraDirs === undefined ? was.dirs : key(p.extraDirs)
    }
    const patch: FlagPatch = {
      ...(next.style !== was.style ? { outputStyle: next.style } : {}),
      ...(next.fast !== was.fast ? { fastMode: next.fast } : {}),
      ...(next.dirs !== was.dirs ? dirsFlag(p.extraDirs!) : {})
    }
    if (!Object.keys(patch).length) return
    this.flags = next
    try {
      await handle.applyFlagSettings(patch)
    } catch (e) {
      this.flags = {
        style: this.flags.style === next.style ? was.style : this.flags.style,
        fast: this.flags.fast === next.fast ? was.fast : this.flags.fast,
        dirs: this.flags.dirs === next.dirs ? was.dirs : this.flags.dirs
      }
      tlog.warn(
        `[${this.tag}] flag settings failed (prompt still delivered): ${e instanceof Error ? e.message : String(e)}`
      )
    }
  }

  public async applyLive(p: PushPromptParams): Promise<void> {
    if (p.permissionMode) this.mode = p.permissionMode
    if (p.model) this.requested = p.model
    const handle = this.handle()
    try {
      if (p.model) {
        tlog.info(`[${this.tag}] pushPrompt setModel ${p.model} (was sdkModel=${this.spawn.model})`)
        await handle?.setModel(p.model)
      }
      if (p.permissionMode) {
        const mode = p.permissionMode === 'bypass' ? 'bypassPermissions' : p.permissionMode
        await handle?.setPermissionMode(mode as SdkPermissionMode)
      }
      if (p.thinking) await handle?.applyFlagSettings({ effortLevel: LIVE_EFFORT[p.thinking] })
      if (p.autoCompactWindow) await handle?.applyFlagSettings({ autoCompactWindow: p.autoCompactWindow })
    } catch (e) {
      tlog.warn(
        `[${this.tag}] live setter failed (steer still delivered): ${e instanceof Error ? e.message : String(e)}`
      )
    }
  }
}
