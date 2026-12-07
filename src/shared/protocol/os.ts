// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ClaudeAuthWithoutConnectors } from './mcp-wire'

export interface ClaudeAccount {
  email?: string
  plan?: string
  planName?: string
  version?: string
  outputStyles?: string[]
  auth?: ClaudeAuthWithoutConnectors
  terminalCli?: string
}

export interface AccountFacts {
  claude?: ClaudeAccount
}

export interface OsApi {
  openInEditor(path: string): Promise<void>
  showInFinder(path: string): Promise<void>
  showInTerminal(path: string): Promise<void>
  openInBrowser(path: string): Promise<void>
  getAccount(): Promise<AccountFacts>
  setKeepAwake(on: boolean): Promise<void>
}
