// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ExternalAgentConfigImportCompletedNotification as Completed } from './server/protocol/v2/ExternalAgentConfigImportCompletedNotification'
import type { ExternalAgentConfigImportParams } from './server/protocol/v2/ExternalAgentConfigImportParams'
import type { RpcConnection } from './server/rpc'

const IMPORT_WAIT_MS = 120_000

const sessionImport = (path: string, cwd: string): ExternalAgentConfigImportParams => ({
  migrationItems: [
    {
      itemType: 'SESSIONS',
      description: 'Continue a Claude session on Codex',
      cwd: null,
      details: { sessions: [{ path, cwd, title: null }], plugins: [], skills: [], mcpServers: [], hooks: [], subagents: [], commands: [] }
    }
  ]
})

class ImportWatch {
  public readonly dispose: () => void
  private readonly seen: Completed[] = []
  private importId: string | undefined
  private settle: ((done: Completed | undefined) => void) | undefined
  private gone = false

  public constructor(rpc: RpcConnection) {
    const off = rpc.onNotification((n) => {
      if (n.method === 'externalAgentConfig/import/completed') this.offer(n.params)
    })
    const offClose = rpc.onClose(() => {
      this.gone = true
      this.settle?.(undefined)
    })
    this.dispose = () => {
      off()
      offClose()
    }
  }

  public completed(importId: string): Promise<Completed | undefined> {
    this.importId = importId
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(undefined), IMPORT_WAIT_MS)
      this.settle = (done) => {
        clearTimeout(timer)
        resolve(done)
      }
      for (const done of this.seen) this.offer(done)
      if (this.gone) this.settle(undefined)
    })
  }

  private offer(done: Completed): void {
    if (this.settle === undefined) this.seen.push(done)
    else if (done.importId === this.importId) this.settle(done)
  }
}

function importedThread(done: Completed | undefined): string {
  if (!done) throw new Error('Codex didn’t finish importing the conversation')
  const target = done.itemTypeResults.flatMap((r) => r.successes)[0]?.target
  if (target) return target
  const failure = done.itemTypeResults.flatMap((r) => r.failures)[0]
  if (failure) throw new Error(`Codex couldn’t import the conversation (${failure.subErrorType ?? failure.failureStage}): ${failure.message}`)
  throw new Error('Codex imported nothing from the conversation')
}

export class CodexSessionImport {
  public constructor(private readonly rpc: () => Promise<RpcConnection>) {}

  public async importClaude(path: string, cwd: string): Promise<string> {
    const rpc = await this.rpc()
    const watch = new ImportWatch(rpc)
    try {
      const { importId } = await rpc.request('externalAgentConfig/import', sessionImport(path, cwd))
      return importedThread(await watch.completed(importId))
    } finally {
      watch.dispose()
    }
  }
}
