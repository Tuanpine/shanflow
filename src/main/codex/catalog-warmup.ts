// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import { codexNotInstalled } from './errors'
import type { AuthMonitor } from './m3-seams'
import type { CodexModelCatalog } from './models'
import type { Model } from './server/protocol/v2/Model'
import type { CodexServerHandle } from './server/supervisor'

export interface CatalogWarmupDeps {
  server(): Promise<CodexServerHandle>
  catalog: CodexModelCatalog
  auth: Pick<AuthMonitor, 'catalogListed' | 'check'>
}

const CATALOG_RETRY_MS = 30_000

const log = logger('codex/engine')

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const visibleCount = (models: Model[]): number => models.filter((m) => !m.hidden).length

export class CatalogWarmup {
  private inFlight: Promise<void> | undefined
  private lastWarmupMs = -Infinity

  public constructor(private readonly deps: CatalogWarmupDeps) {}

  public warm(): void {
    const now = Date.now()
    if (this.inFlight || now - this.lastWarmupMs < CATALOG_RETRY_MS) return
    this.lastWarmupMs = now
    this.inFlight = this.fetch().finally(() => {
      this.inFlight = undefined
    })
  }

  public async relist(handle: CodexServerHandle): Promise<number> {
    this.deps.catalog.invalidate()
    return visibleCount(await this.deps.catalog.list(handle.rpc, handle.generation))
  }

  private async fetch(): Promise<void> {
    try {
      const handle = await this.deps.server()
      this.deps.auth.catalogListed(visibleCount(await this.deps.catalog.list(handle.rpc, handle.generation)))
      await this.deps.auth.check(undefined)
    } catch (err) {
      if (codexNotInstalled(err)) log.debug(`background model/list skipped: ${errorText(err)}`)
      else log.warn(`background model/list failed: ${errorText(err)}`)
    }
  }
}
