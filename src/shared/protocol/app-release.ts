// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface QuitFacts {
  running: number
  queued: number
  large: number
  scheduled?: number | undefined
  scheduledNext?: number | undefined
  processes?: number | undefined
}

export type SignInShell = 'claude' | 'antigravity'

export type QuitProcess =
  | { kind: 'terminal'; terminalId: string; sessionId: string; name: string; command?: string | undefined }
  | { kind: 'run'; runId: string; projectId: string; name: string; step?: { at: number; of: number } | undefined; stops: boolean }
  | { kind: 'sign-in'; engine: SignInShell }

export type ReleaseChannel = 'dev' | 'eap' | 'stable'

export interface AvailableUpdate {
  version: string
  url: string
  ready?: boolean | undefined
}

export interface UpdateApi {
  getAvailableUpdate(): Promise<AvailableUpdate | null>
  restartToUpdate(): Promise<void>
}
