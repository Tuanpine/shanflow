// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { servedUrl } from '@shared/loopback'
import type { LiveRun } from './smart-run-types'

export const READY_WAIT_MS = 30_000
const READY_SCAN_CAP = 4_096

export function watchService(entry: LiveRun, isCurrent: () => boolean, changed: () => void): void {
  if (!entry.service || entry.stepIndex !== entry.steps.length - 1) return
  entry.readyScan = ''
  entry.readyTimer = setTimeout(() => {
    if (!isCurrent() || entry.service?.state !== 'starting') return
    entry.service = { state: 'unseen' }
    changed()
  }, READY_WAIT_MS)
  entry.readyTimer.unref?.()
}

export function scanForAddress(entry: LiveRun, chunk: string): boolean {
  if (entry.readyScan === undefined || entry.service?.state === 'ready') return false
  entry.readyScan = (entry.readyScan + chunk).slice(-READY_SCAN_CAP)
  const url = servedUrl(entry.readyScan)
  if (!url) return false
  entry.service = { state: 'ready', url: url.href }
  entry.readyScan = undefined
  return true
}
