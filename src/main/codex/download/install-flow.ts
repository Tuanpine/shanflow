// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth, EngineState } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { AuthMonitor } from '../m3-seams'
import type { DownloadState } from '../availability'
import { CodexDownloadError, type CodexDownloads } from './installer'

const log = logger('codex/download')
const STILL_UNUSABLE: ReadonlySet<EngineState> = new Set(['missing', 'unsupported', 'cant-start'])

export async function installAndRebind(downloads: CodexDownloads, auth: AuthMonitor): Promise<EngineAuth> {
  if (downloads.busy()) return auth.snapshot()
  auth.download({ received: 0 })
  try {
    await downloads.install({ received: (received) => auth.download({ received }), installing: () => auth.download({ installing: true }) })
  } catch (err) {
    log.warn(`codex download failed: ${err instanceof Error ? err.message : String(err)}`)
    auth.download(err instanceof CodexDownloadError && err.kind === 'cancelled' ? {} : failureCopy(err))
    return auth.snapshot()
  }
  auth.download({})
  const after = await auth.binaryChanged()
  if (!STILL_UNUSABLE.has(after.state)) return after
  log.warn(`the downloaded Codex didn't start: ${after.state} ${after.detail ?? ''}`)
  auth.download({ error: 'It downloaded but wouldn’t start.' })
  return auth.snapshot()
}

const MISMATCH = 'The file didn’t match OpenAI’s, so it wasn’t installed.'

export function failureCopy(err: unknown): DownloadState {
  if (err instanceof CodexDownloadError) {
    if (err.kind === 'http') return { error: `Couldn’t download it (${err.message}).` }
    return { error: err.kind === 'stalled' ? 'The download stalled.' : MISMATCH }
  }
  if ((err as NodeJS.ErrnoException | undefined)?.code === 'ENOSPC') return { error: 'Not enough disk space.' }
  return { error: 'Couldn’t download it.', errorDetail: err instanceof Error ? err.message : String(err) }
}
