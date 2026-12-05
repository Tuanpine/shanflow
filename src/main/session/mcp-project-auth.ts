// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpAuthOutcome, McpServerStatus } from '@shared/protocol'
import { mcpCliCommand } from '@shared/mcp'
import type { ExternalUrlOpener, McpAuthStart } from '../ports'
import { withTimeout } from '../platform/with-timeout'
import type { McpProjectHandles, McpRuntime } from './mcp-project-handles'

export interface SignInWait {
  totalMs: number
  pollMs: number
}

const SIGN_IN_WAIT: SignInWait = { totalMs: 305_000, pollMs: 1_000 }
const RECONNECT_TIMEOUT_MS = 10_000
const STATUS_TIMEOUT_MS = 3_000

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
const failed = (e: unknown): McpAuthOutcome => ({ kind: 'failed', error: e instanceof Error ? e.message : String(e) })

function inTerminal(verb: 'login' | 'logout', name: string, cwd: string): McpAuthOutcome {
  return { kind: 'use-terminal', command: mcpCliCommand(verb, name), cwd }
}

async function reconnectAll(handles: McpRuntime[], name: string): Promise<void> {
  await Promise.allSettled(
    handles.map(async (h) => {
      if (h.reconnectMcpServer) await withTimeout(h.reconnectMcpServer(name), RECONNECT_TIMEOUT_MS)
    })
  )
}

async function statusOf(h: McpRuntime, name: string): Promise<McpServerStatus | undefined> {
  if (!h.mcpServerStatus) return undefined
  return (await withTimeout(h.mcpServerStatus(), STATUS_TIMEOUT_MS)).find((s) => s.name === name)
}

export class McpProjectAuth {
  public constructor(
    private readonly handles: McpProjectHandles,
    private readonly allRuns: () => McpRuntime[],
    private readonly opener: ExternalUrlOpener | undefined,
    private readonly wait: SignInWait = SIGN_IN_WAIT
  ) {}

  public signIn(projectId: string, projectPath: string, name: string): Promise<McpAuthOutcome> {
    const opener = this.opener
    if (!opener) return Promise.resolve(inTerminal('login', name, projectPath))
    return this.handles
      .use(projectId, projectPath, async (first): Promise<McpAuthOutcome> => {
        const start: McpAuthStart = (await first.mcpAuthenticate?.(name)) ?? { kind: 'unavailable' }
        if (start.kind === 'unavailable' || start.kind === 'browser') return inTerminal('login', name, projectPath)
        if (start.kind === 'callback') {
          await opener.open(start.url)
          if (!(await this.connected(first, name))) return { kind: 'failed', error: 'Sign-in did not finish in the browser' }
        }
        await reconnectAll(this.othersThan(first), name)
        return { kind: 'signed-in' }
      })
      .catch(failed)
  }

  public signOut(projectId: string, projectPath: string, name: string): Promise<McpAuthOutcome> {
    return this.handles
      .use(projectId, projectPath, async (first): Promise<McpAuthOutcome> => {
        if ((await first.mcpClearAuth?.(name)) !== 'cleared') return inTerminal('logout', name, projectPath)
        await reconnectAll(this.othersThan(first), name)
        return { kind: 'signed-out' }
      })
      .catch(failed)
  }

  public reconnect(projectId: string, projectPath: string, name: string): Promise<McpServerStatus | null> {
    return this.handles
      .use(projectId, projectPath, async (first) => {
        await reconnectAll([first, ...this.othersThan(first)], name)
        return (await statusOf(first, name)) ?? null
      })
      .catch(() => null)
  }

  private othersThan(first: McpRuntime): McpRuntime[] {
    return this.allRuns().filter((r) => r !== first)
  }

  private async connected(h: McpRuntime, name: string): Promise<boolean> {
    const deadline = Date.now() + this.wait.totalMs
    while (Date.now() < deadline) {
      if ((await statusOf(h, name))?.status === 'connected') return true
      await delay(this.wait.pollMs)
    }
    return false
  }
}
