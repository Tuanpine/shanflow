// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, useState } from 'react'
import { DELETE_SCHEDULE_TOOL, SAVE_SCHEDULE_TOOL } from '@shared/tool-kind'
import { useStore, type SessionTask, type ThreadItem } from '../../../store'
import { isRewound, windowBlocks, windowStart } from '../blocks'

const PLUMBING_TOOLS: ReadonlySet<string> = new Set([
  'ToolSearch',
  'mcp__diagram__check_mermaid',
  SAVE_SCHEDULE_TOOL,
  DELETE_SCHEDULE_TOOL
])

export const WINDOW = 30

export function isThreadVisible(it: ThreadItem): boolean {
  if (it.role === 'user') return !it.steer
  return !(it.role === 'action' && PLUMBING_TOOLS.has(it.card.tool ?? ''))
}

function hiddenKey(tasks: Record<string, SessionTask> | undefined): string {
  const ids: string[] = []
  for (const t of Object.values(tasks ?? {})) if (t.skipTranscript && t.toolUseId) ids.push(t.toolUseId)
  return ids.join('\n')
}

export function useThreadBlocks(sessionId: string, items: ThreadItem[]) {
  const [limit, setLimit] = useState(WINDOW)
  const key = useStore((s) => hiddenKey(s.tasks[sessionId]))
  const hiddenActionIds = useMemo(() => new Set(key ? key.split('\n') : []), [key])

  const visible = useMemo(() => items.filter(isThreadVisible), [items])

  const { blocks, start } = useMemo(
    () => windowBlocks(visible, limit, hiddenActionIds),
    [visible, limit, hiddenActionIds]
  )

  const lastAssistIdx = useMemo(() => {
    for (let i = blocks.length - 1; i >= 0; i--) if (blocks[i]?.kind === 'assist' && !isRewound(blocks[i]!)) return i
    return -1
  }, [blocks])

  const blocksFrom = (id: string): number => {
    const at = visible.findIndex((it) => it.id === id)
    return at < 0 ? 0 : windowStart(visible.slice(at), Infinity, hiddenActionIds).totalBlocks
  }

  return { start, blocks, lastAssistIdx, blocksFrom, limit, setLimit }
}

export type ThreadBlocks = ReturnType<typeof useThreadBlocks>
