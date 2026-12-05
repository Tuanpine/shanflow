// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpAuthOutcome } from '@shared/protocol'
import type { ExternalUrlOpener } from '../../ports'
import type { RpcConnection } from '../server/rpc'
import type { CodexAppFacts, CodexAppsState } from './apps'
import { CodexMcpAuth, SIGN_IN_TIMEOUT_SECS, type McpSignInResult } from './auth'

export interface CodexSignInDeps {
  rpc(): Promise<RpcConnection>
  opener: ExternalUrlOpener
  refreshApps(): Promise<CodexAppsState | undefined>
}

export interface SignInWait {
  windowMs: number
  pollMs: number
}

const WAIT: SignInWait = { windowMs: SIGN_IN_TIMEOUT_SECS * 1000, pollMs: 5_000 }
export const SIGN_IN_WINDOW_MS = SIGN_IN_TIMEOUT_SECS * 1000 + 15_000
const NOT_FINISHED = 'Sign-in did not finish in the browser'

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const message = (err: unknown): string => (err instanceof Error ? err.message : String(err))

export function signInFailure(name: string, error: string): McpAuthOutcome {
  if (/Address already in use|os error 10048/.test(error)) return { kind: 'failed', error: `A sign-in to ${name} is already waiting in your browser` }
  if (error.startsWith('timed out waiting for OAuth callback')) return { kind: 'failed', error: NOT_FINISHED }
  if (error.startsWith('OAuth provider returned')) return { kind: 'failed', error: `The provider declined the sign-in (${error})` }
  return { kind: 'failed', error }
}

function outcomeOf(name: string, result: McpSignInResult): McpAuthOutcome {
  if (result === 'ok') return { kind: 'signed-in' }
  return result === 'cancelled' ? { kind: 'failed', error: NOT_FINISHED } : signInFailure(name, result.error)
}

export class CodexMcpSignIn {
  private readonly auth: CodexMcpAuth

  public constructor(private readonly deps: CodexSignInDeps, private readonly wait: SignInWait = WAIT) {
    this.auth = new CodexMcpAuth({ rpc: () => deps.rpc(), openExternal: (url) => deps.opener.open(url) })
  }

  public server(name: string): Promise<McpAuthOutcome> {
    return this.auth.signIn(name, AbortSignal.timeout(SIGN_IN_WINDOW_MS)).then(
      (result) => outcomeOf(name, result),
      (err: unknown) => signInFailure(name, message(err))
    )
  }

  public async app(app: CodexAppFacts): Promise<McpAuthOutcome> {
    if (app.installUrl === undefined) return { kind: 'failed', error: `ChatGPT has no connect page for ${app.name}` }
    try {
      await this.deps.opener.open(app.installUrl)
      for (const deadline = Date.now() + this.wait.windowMs; Date.now() < deadline; ) {
        await delay(this.wait.pollMs)
        const apps = await this.deps.refreshApps()
        if (apps?.state === 'ready' && apps.apps.some((a) => a.id === app.id && a.accessible)) return { kind: 'signed-in' }
      }
      return { kind: 'failed', error: NOT_FINISHED }
    } catch (err) {
      return { kind: 'failed', error: message(err) }
    }
  }
}
