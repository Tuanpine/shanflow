// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StoreApi, UseBoundStore } from 'zustand'
import { ENGINE_NAME, sessionEngine } from '@shared/codex'
import type { ProjectId, Session, SmartRunView } from '@shared/protocol'
import type { BrowserOwn } from './kit'

export interface BrowserHostState {
  sessions: ReadonlyArray<Pick<Session, 'id' | 'projectId' | 'projectPath' | 'engine' | 'agentSessionId'>>
  projects: ReadonlyArray<{ id: ProjectId; browserKeepCookies?: false | undefined }>
  smartRuns: Record<string, SmartRunView[]>
  smartRunOutput: Record<string, string[]>
  loadSmartRuns(projectId: string): Promise<void>
  runSmartRun(runId: string): void
}

export type BrowserState = BrowserOwn & BrowserHostState

export interface BrowserHostHooks {
  overlayAbove(): boolean
  stop(sessionId: string): void
  projectSettings(projectId: ProjectId): void
  openPath?: (path: string) => void
  shotToMessage?: (pageId: string) => void
}

type Bound = UseBoundStore<StoreApi<BrowserState>>

let bound: Bound
let hooks: BrowserHostHooks

export function bindBrowserStore(store: Bound, host: BrowserHostHooks): void {
  bound = store
  hooks = host
}

export const useStore = Object.assign(<U>(select: (s: BrowserState) => U): U => bound(select), {
  getState: (): BrowserState => bound.getState(),
  setState: (patch: Partial<BrowserState>): void => bound.setState(patch),
  subscribe: (listener: (s: BrowserState, prev: BrowserState) => void): (() => void) => bound.subscribe(listener)
})

export const browserHost = (): BrowserHostHooks => hooks

export function engineName(s: Pick<BrowserState, 'sessions'>, sessionId: string): string {
  const session = s.sessions.find((x) => x.id === sessionId)
  return ENGINE_NAME[session ? sessionEngine(session) : 'claude']
}
