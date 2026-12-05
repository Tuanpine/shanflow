// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
/// <reference types="electron-vite/node" />
import { readdir, rm } from 'fs/promises'
import { availableParallelism } from 'node:os'
import { join } from 'path'
import createScanWorker from './facts-scan-worker?nodeWorker'
import { FACTS_CACHE_FORMAT } from './facts-cache'
import { InProcessFactsScanner } from './facts-scanner'
import { WorkerFactsPool } from './facts-worker-pool'
import { configureFactsScanner } from './session-transcripts'

const WORKER_HEAP_MB = 256

async function dropOtherVersions(root: string, current: string): Promise<void> {
  const names = await readdir(root).catch(() => [])
  await Promise.all(
    names.filter((n) => n !== current).map((n) => rm(join(root, n), { recursive: true, force: true }).catch(() => undefined))
  )
}

export function persistInsightsFacts(root: string, appVersion: string): void {
  const current = `${FACTS_CACHE_FORMAT}-${appVersion}`
  void dropOtherVersions(root, current)
  const dir = join(root, current)
  const spawn = (): ReturnType<typeof createScanWorker> =>
    createScanWorker({ resourceLimits: { maxOldGenerationSizeMb: WORKER_HEAP_MB } })
  const size = Math.max(1, Math.min(4, availableParallelism() - 2))
  configureFactsScanner(new WorkerFactsPool(spawn, { size, cacheDir: dir, fallback: new InProcessFactsScanner(dir) }))
}
