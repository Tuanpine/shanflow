// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import type { BrowserJars, KeepCookies } from '../ports'
import type { GuestDriver, GuestOwner } from './guest-driver'
import { partitionFor } from './partition'

export interface JarSwitchDeps {
  pages: { list(): BrowserPage[]; takeOver(pageId: string): void } & Pick<GuestOwner, 'pageFacts'>
  guests: Pick<GuestDriver, 'release' | 'go' | 'attached'>
  remount(page: BrowserPage): void
  jars?: BrowserJars | undefined
  keep?: KeepCookies | undefined
}

const MEMORY_ONLY: BrowserJars & KeepCookies = {
  copyCookies: () => Promise.resolve(),
  clear: () => Promise.resolve(),
  exists: () => false,
  keeps: () => false,
  save: () => {}
}

const REMOUNT_MS = 10_000

export class JarSwitch {
  private readonly jars: BrowserJars
  private readonly keep: KeepCookies

  public constructor(private readonly deps: JarSwitchDeps) {
    this.jars = deps.jars ?? MEMORY_ONLY
    this.keep = deps.keep ?? MEMORY_ONLY
  }

  public async setKeepCookies(projectPath: string, on: boolean): Promise<void> {
    if (this.keep.keeps(projectPath) === on) return
    this.takeOver(projectPath)
    const memory = partitionFor(projectPath, false)
    const persist = partitionFor(projectPath, true)
    if (on) await this.jars.copyCookies(memory, persist)
    else await Promise.all([this.jars.clear(persist), this.jars.clear(memory)])
    this.keep.save(projectPath, on)
    const moved = this.takeOver(projectPath)
    for (const page of moved) {
      this.deps.guests.release(page.id)
      this.deps.remount(page)
    }
    if (!on) this.clearOnceRemounted(projectPath, moved)
  }

  public async clearData(projectPath: string): Promise<void> {
    this.takeOver(projectPath)
    const persist = partitionFor(projectPath, true)
    const disk = this.jars.exists(persist) ? [this.jars.clear(persist)] : []
    await Promise.all([this.jars.clear(partitionFor(projectPath, false)), ...disk])
    for (const page of this.pagesOf(projectPath)) this.deps.guests.go(page.id, 'reload')
  }

  private clearOnceRemounted(projectPath: string, pages: BrowserPage[]): void {
    void Promise.all(pages.map((p) => this.deps.guests.attached(p.id, REMOUNT_MS)))
      .then(() => (this.keep.keeps(projectPath) ? undefined : this.jars.clear(partitionFor(projectPath, true))))
      .catch(() => undefined)
  }

  private takeOver(projectPath: string): BrowserPage[] {
    for (const page of this.pagesOf(projectPath)) this.deps.pages.takeOver(page.id)
    return this.pagesOf(projectPath)
  }

  private pagesOf(projectPath: string): BrowserPage[] {
    return this.deps.pages.list().filter((p) => this.deps.pages.pageFacts(p.id)?.projectPath === projectPath)
  }
}
