// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunningApp } from '../ports'

const key = (s: string): string => s.trim().toLowerCase()

export class AppApprovals {
  private readonly bySession = new Map<string, Set<string>>()

  public allows(sessionId: string, app: Pick<RunningApp, 'id' | 'name'>): boolean {
    return this.allowsName(sessionId, app.id) || this.allowsName(sessionId, app.name)
  }

  public allowsName(sessionId: string, nameOrId: string): boolean {
    return this.bySession.get(sessionId)?.has(key(nameOrId)) ?? false
  }

  public allow(sessionId: string, apps: readonly Pick<RunningApp, 'id' | 'name'>[]): void {
    const set = this.bySession.get(sessionId) ?? new Set<string>()
    for (const app of apps) set.add(key(app.id)).add(key(app.name))
    this.bySession.set(sessionId, set)
  }

  public forget(sessionId: string): void {
    this.bySession.delete(sessionId)
  }
}
