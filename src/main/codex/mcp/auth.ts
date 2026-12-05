// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpServerOauthLoginCompletedNotification as Completed } from '../server/protocol/v2/McpServerOauthLoginCompletedNotification'
import type { RpcConnection } from '../server/rpc'

export type McpSignInResult = 'ok' | 'cancelled' | { error: string }

export const SIGN_IN_TIMEOUT_SECS = 180

export interface McpAuthDeps {
  rpc(): Promise<RpcConnection>
  openExternal(url: string): Promise<void>
}

type LoginEnd = Completed | 'cancelled' | 'gone'

class LoginWatch {
  public readonly dispose: () => void
  private readonly seen: Completed[] = []
  private loginId: string | null | undefined
  private settle: ((done: LoginEnd) => void) | undefined
  private gone = false

  public constructor(rpc: RpcConnection, name: string, signal: AbortSignal) {
    const off = rpc.onNotification((n) => {
      if (n.method === 'mcpServer/oauthLogin/completed' && n.params.name === name) this.offer(n.params)
    })
    const offClose = rpc.onClose(() => {
      this.gone = true
      this.settle?.('gone')
    })
    const abort = (): void => this.settle?.('cancelled')
    signal.addEventListener('abort', abort, { once: true })
    this.dispose = () => {
      off()
      offClose()
      signal.removeEventListener('abort', abort)
    }
  }

  public wait(loginId: string | undefined, signal: AbortSignal): Promise<LoginEnd> {
    this.loginId = loginId
    return new Promise((resolve) => {
      this.settle = resolve
      if (signal.aborted) resolve('cancelled')
      for (const done of this.seen) this.offer(done)
      if (this.gone) resolve('gone')
    })
  }

  private offer(done: Completed): void {
    if (this.settle === undefined) this.seen.push(done)
    else if (this.loginId === undefined || done.loginId === undefined || done.loginId === null || done.loginId === this.loginId) this.settle(done)
  }
}

export class CodexMcpAuth {
  public constructor(private readonly deps: McpAuthDeps) {}

  public async signIn(name: string, signal: AbortSignal): Promise<McpSignInResult> {
    if (signal.aborted) return 'cancelled'
    const rpc = await this.deps.rpc()
    const watch = new LoginWatch(rpc, name, signal)
    try {
      const login = await rpc.request('mcpServer/oauth/login', { name, timeoutSecs: SIGN_IN_TIMEOUT_SECS as unknown as bigint })
      if (signal.aborted) return 'cancelled'
      if (login.authorizationUrl === '') return { error: `Codex returned no sign-in page for ${name}` }
      await this.deps.openExternal(login.authorizationUrl)
      const done = await watch.wait(login.loginId, signal)
      if (done === 'cancelled') return 'cancelled'
      if (done === 'gone') return { error: `Codex stopped during sign-in to ${name}` }
      if (!done.success) return { error: done.error ?? `Signing in to ${name} failed` }
      await rpc.request('config/mcpServer/reload', undefined)
      return 'ok'
    } finally {
      watch.dispose()
    }
  }
}
