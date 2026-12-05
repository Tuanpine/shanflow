// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserSavedSite, Session } from '@shared/protocol'
import type { SavedSites, SessionStore } from '../ports'

export interface SiteRows {
  has(projectPath: string, host: string): boolean
  list(projectPath: string): BrowserSavedSite[]
  remove(projectPath: string, host: string): void
  forgetProject(projectPath: string): void
}

export class ProjectSavedSites implements SavedSites {
  public constructor(
    private readonly rows: SiteRows,
    private readonly sessions: Pick<SessionStore, 'getSession'>
  ) {}

  public has(sessionId: string, host: string): boolean {
    const session = this.writer(sessionId)
    return !!session && this.rows.has(session.projectPath, host)
  }

  public list(projectPath: string): BrowserSavedSite[] {
    return this.rows.list(projectPath)
  }

  public remove(projectPath: string, host: string): BrowserSavedSite[] {
    this.rows.remove(projectPath, host)
    return this.rows.list(projectPath)
  }

  public forgetProject(projectPath: string): void {
    this.rows.forgetProject(projectPath)
  }

  private writer(sessionId: string): Session | undefined {
    const session = this.sessions.getSession(sessionId)
    return session?.readOnly === 'review' ? undefined : session
  }
}
