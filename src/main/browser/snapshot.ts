// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserImage } from '@shared/protocol'
import type { GuestDriver } from './guest-driver'

const SNAPSHOT_EDGE = 1568

export async function snapshotPage(guests: GuestDriver, pageId: string): Promise<BrowserImage | null> {
  const handle = await guests.attached(pageId, 0)
  const image = await handle?.capture(undefined, SNAPSHOT_EDGE).catch(() => undefined)
  return image ?? null
}
