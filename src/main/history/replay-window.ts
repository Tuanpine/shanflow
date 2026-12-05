// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'fs'
import type { HistoryItem, HistoryPage } from '@shared/protocol'
import { MAX_READ_BYTES, dedupeFrames, readTrailing, transcriptFrames, transcriptPath, warmChain } from '../transcript'
import { loadRewindRoots } from '../transcript/rewind-sidecar'
import { collectSteps, runYielding } from '../transcript/stream'
import { loadPlanDecisions } from '../transcript/plan-decision-sidecar'
import { loadThinkingSidecar } from '../transcript/thinking-sidecar'
import type { AnsweredQuestionEntry, HistoryReadOpts } from '../ports'
import { logger } from '../platform/logger'
import { MAX_HISTORY, replaySteps, type ParseHistoryOpts } from './parse-history'

const hlog = logger('history')

export const REPLAY_READ_CEILING_BYTES = 64 * 1024 * 1024
const TAIL_READ_BYTES = 256 * 1024

export interface ReplayWindowOpts extends ParseHistoryOpts {
  startBytes?: number
  ceilingBytes?: number
  maxItems?: number
}

const parseWindow = async (raw: string, opts: ParseHistoryOpts): Promise<HistoryItem[]> =>
  runYielding(replaySteps(dedupeFrames(await runYielding(collectSteps(transcriptFrames(raw)))), opts))

export async function readReplayWindow(file: string, opts: ReplayWindowOpts = {}): Promise<HistoryPage> {
  const ceiling = opts.ceilingBytes ?? REPLAY_READ_CEILING_BYTES
  const maxItems = opts.maxItems ?? MAX_HISTORY
  let cap = opts.startBytes ?? MAX_READ_BYTES
  let read = readTrailing(file, cap)
  let items = await parseWindow(read.raw, opts)
  while (items.length < maxItems && read.truncatedBytes > 0 && cap < ceiling) {
    cap = Math.min(Math.max(cap * 2, Math.ceil((cap * maxItems * 1.25) / Math.max(items.length, 1))), ceiling)
    read = readTrailing(file, cap)
    items = await parseWindow(read.raw, opts)
  }
  const droppedItems = Math.max(0, items.length - maxItems)
  return {
    items: droppedItems ? items.slice(-maxItems) : items,
    ...(read.truncatedBytes ? { truncatedBytes: read.truncatedBytes } : {}),
    ...(droppedItems ? { droppedItems } : {})
  }
}

export interface HistorySidecars {
  partials?: Record<string, string>
  answered?: AnsweredQuestionEntry[]
}

export async function getHistory(
  projectPath: string,
  agentSessionId: string,
  sidecars: HistorySidecars = {},
  opts: HistoryReadOpts = {}
): Promise<HistoryPage> {
  const file = transcriptPath(projectPath, agentSessionId)
  if (!existsSync(file)) return { items: [] }

  const deadRoots = loadRewindRoots(agentSessionId)
  if (deadRoots.length) void warmChain(file)
  try {
    const page = await readReplayWindow(file, {
      partials: sidecars.partials ?? {},
      answered: new Map(sidecars.answered?.map((e) => [e.toolUseId, e])),
      sidecar: loadThinkingSidecar(agentSessionId),
      deadRoots,
      planDecisions: loadPlanDecisions(agentSessionId),
      cwd: projectPath,
      ...(opts.all ? { startBytes: Number.POSITIVE_INFINITY, maxItems: Number.POSITIVE_INFINITY } : {}),
      ...(opts.tail ? { startBytes: TAIL_READ_BYTES, ceilingBytes: TAIL_READ_BYTES } : {})
    })
    if (!opts.tail && (page.truncatedBytes || page.droppedItems)) {
      hlog.info(
        `[${agentSessionId.slice(0, 8)}] replay window truncated: ${page.truncatedBytes ?? 0} bytes before window, ${page.droppedItems ?? 0} items over cap`
      )
    }
    return page
  } catch (e) {
    hlog.error(`[${agentSessionId.slice(0, 8)}] getHistory parse failed (thread renders empty): ${e instanceof Error ? e.message : e}`)
    return { items: [] }
  }
}
