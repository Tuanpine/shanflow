// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserSavedSite } from '@shared/protocol'
import type { Persistence } from './store'

export interface BrowserSiteGrant extends BrowserSavedSite {
  projectPath: string
}

export class BrowserSitesStore {
  public constructor(private readonly persist: Persistence) {}

  private get rows(): BrowserSiteGrant[] {
    return this.persist.data.browserSiteGrants
  }

  public has(projectPath: string, host: string): boolean {
    return this.rows.some((r) => r.projectPath === projectPath && r.host === host)
  }

  public save(grant: BrowserSiteGrant): void {
    const i = this.rows.findIndex((r) => r.projectPath === grant.projectPath && r.host === grant.host)
    if (i >= 0) this.rows[i] = grant
    else this.rows.push(grant)
    this.persist.flush()
  }

  public list(projectPath: string): BrowserSavedSite[] {
    return this.rows
      .filter((r) => r.projectPath === projectPath)
      .map(({ host, savedAt, savedFrom }) => (savedFrom === undefined ? { host, savedAt } : { host, savedAt, savedFrom }))
  }

  public remove(projectPath: string, host: string): void {
    this.keep((r) => r.projectPath !== projectPath || r.host !== host)
  }

  public forgetProject(projectPath: string): void {
    this.keep((r) => r.projectPath !== projectPath)
  }

  private keep(test: (r: BrowserSiteGrant) => boolean): void {
    const kept = this.rows.filter(test)
    if (kept.length === this.rows.length) return
    this.persist.data.browserSiteGrants = kept
    this.persist.flush()
  }
}
