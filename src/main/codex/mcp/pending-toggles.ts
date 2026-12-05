// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpToggleTarget } from './config-write'

export interface PendingToggle { target: McpToggleTarget; enabled: boolean; after: number }

const idOf = (target: McpToggleTarget): string => ('server' in target ? `server:${target.server}` : `app:${target.app}`)

export class PendingToggles {
  private readonly held = new Map<string, Map<string, PendingToggle>>()

  public hold(key: string, target: McpToggleTarget, enabled: boolean): PendingToggle {
    const toggle = { target, enabled, after: Number.POSITIVE_INFINITY }
    this.held.set(key, (this.held.get(key) ?? new Map<string, PendingToggle>()).set(idOf(target), toggle))
    return toggle
  }

  public drop(key: string, toggle: PendingToggle): void {
    const toggles = this.held.get(key)
    if (toggles?.get(idOf(toggle.target)) === toggle) toggles.delete(idOf(toggle.target))
  }

  public settled(key: string, startedAt: number): void {
    for (const toggle of this.of(key)) if (toggle.after < startedAt) this.drop(key, toggle)
  }

  public of(key: string): PendingToggle[] {
    return [...(this.held.get(key)?.values() ?? [])]
  }

  public forget(key: string): void {
    this.held.delete(key)
  }

  public clear(): void {
    this.held.clear()
  }
}
