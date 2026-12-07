// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionKind, FileChange, TaskEndStatus, WakeKind, WakeTask } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { lineDiff, opSides } from '@shared/line-diff'
import {
  groupSegments,
  mcpServer,
  type ActionItem,
  type GroupMember,
  type GroupSegment
} from './units'
import { isBrowserTool, isChromeTool } from '../browser/browserRow'
import { isComputerTool } from './actions/computerRow'
import { clip, narrateAction } from '../lib/actionVerb'
import { fmtTokens } from '../lib/format'
import { plural } from '../lib/plural'

const STEP_NOUN: Partial<Record<ActionKind, string>> = {
  read: 'read',
  search: 'search',
  edit: 'edit',
  write: 'write',
  bash: 'command'
}
const NOUN_ORDER = ['read', 'search', 'edit', 'write', 'command', 'background task']

function segmentNoun(seg: Exclude<GroupSegment, { kind: 'think' }>): string {
  if (seg.kind === 'rollup')
    return seg.items.some((it) => it.card.kind === 'write') ? 'write' : 'edit'
  const server = mcpServer(seg.item.card)
  if (server) {
    if (isBrowserTool(seg.item.card.tool)) return 'browser call'
    if (isComputerTool(seg.item.card.tool)) return 'computer call'
    return isChromeTool(seg.item.card.tool) ? 'Chrome call' : `${server} call`
  }
  if (seg.item.card.background) return 'background task'
  const kind = seg.item.card.kind
  return STEP_NOUN[kind] ?? kind
}

export function groupCounts(items: ActionItem[]): string[] {
  const byNoun = new Map<string, number>()
  for (const seg of groupSegments(items)) {
    if (seg.kind === 'think') continue
    const noun = segmentNoun(seg)
    byNoun.set(noun, (byNoun.get(noun) ?? 0) + 1)
  }
  const nouns = [...byNoun.keys()].sort((a, b) => {
    const ia = NOUN_ORDER.indexOf(a)
    const ib = NOUN_ORDER.indexOf(b)
    return (ia === -1 ? NOUN_ORDER.length : ia) - (ib === -1 ? NOUN_ORDER.length : ib)
  })
  return nouns.map((noun) => plural(byNoun.get(noun)!, noun))
}

const WAKE_NOUN: Record<WakeKind, string> = { command: 'background command', agent: 'agent', workflow: 'workflow' }
const WAKE_EVENT: Record<TaskEndStatus, string> = { completed: 'finished', failed: 'failed', stopped: 'stopped' }
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

const wakeNoun = (t: WakeTask): string => (t.engine ? `${ENGINE_NAME[t.engine]} agent` : capital(WAKE_NOUN[t.kind]))

export const wakeLabel = (t: WakeTask): string => `${wakeNoun(t)} ${WAKE_EVENT[t.status]}`

export function wakeRowLabel(t: WakeTask): string {
  if (t.kind !== 'workflow') return wakeLabel(t)
  const ran = t.phases ? plural(t.phases, 'phase') : t.agents ? plural(t.agents, 'agent') : undefined
  return ran ? `${wakeLabel(t)}, ran ${ran}` : wakeLabel(t)
}

export function wakeClause(tasks: WakeTask[]): string {
  if (tasks.length === 1) return wakeLabel(tasks[0]!)
  const kinds = new Set(tasks.map((t) => t.kind))
  const noun = kinds.size === 1 ? WAKE_NOUN[tasks[0]!.kind] : 'background task'
  const verb = new Set(tasks.map((t) => t.status)).size > 1 ? 'ended' : WAKE_EVENT[tasks[0]!.status]
  return `${tasks.length} ${noun}s ${verb}`
}

export function workingMember(items: GroupMember[]): GroupMember | undefined {
  for (let i = items.length - 1; i >= 0; i--) {
    const m = items[i]!
    if (m.role === 'thinking' ? m.streaming : m.card.status === 'running') return m
  }
  return undefined
}

export function liveNarration(m: GroupMember): string {
  if (m.role === 'thinking') return m.tokens ? `Thinking · ${fmtTokens(m.tokens)} tokens` : 'Thinking'
  const title = m.card.kind === 'bash' ? (m.summaryText ?? m.card.subtitle ?? '').trim() : ''
  return title ? clip(title) : narrateAction(m)
}

interface EditChain {
  before: string
  after: string
}

function chainOps(diffs: FileChange[]): EditChain[] {
  const chains: EditChain[] = []
  for (const d of diffs) {
    const op = opSides(d.hunks)
    const host = op.before
      ? [...chains].reverse().find((c) => c.after.includes(op.before))
      : undefined
    if (host) host.after = host.after.replace(op.before, () => op.after)
    else chains.push(op)
  }
  return chains
}

function stitchOps(last: FileChange, ops: FileChange[]): FileChange {
  return {
    ...last,
    additions: ops.reduce((n, d) => n + d.additions, 0),
    deletions: ops.reduce((n, d) => n + d.deletions, 0),
    hunks: ops.flatMap((d, i) => [{ type: 'hunk' as const, text: `@@ edit ${i + 1} of ${ops.length} @@` }, ...d.hunks])
  }
}

export function editRollupNetDiff(items: ActionItem[]): FileChange | undefined {
  const diffs = items.flatMap((it) => it.diff ?? [])
  const last = diffs[diffs.length - 1]
  if (!last || diffs.length === 1) return last
  if (diffs.some((d) => d.truncated)) return stitchOps(last, diffs)

  const nets = chainOps(diffs).map((c) => lineDiff(c.before, c.after))
  return {
    ...last,
    additions: nets.reduce((n, d) => n + d.additions, 0),
    deletions: nets.reduce((n, d) => n + d.deletions, 0),
    ...(nets.some((d) => d.truncated) ? { truncated: true } : {}),
    hunks:
      nets.length === 1
        ? nets[0]!.hunks
        : nets.flatMap((d, i) => [
            { type: 'hunk' as const, text: `@@ change ${i + 1} of ${nets.length} @@` },
            ...d.hunks
          ])
  }
}

export function editRollupSummary(items: ActionItem[]): {
  verb: string
  countWord: 'changes' | 'edits'
  count: number
  additions: number
  deletions: number
  failed: boolean
  anyRunning: boolean
} {
  const failed = items.some((it) => it.card.status === 'error')
  const anyRunning = items.some((it) => it.card.status === 'running')
  const hasCreate = items.some((it) => it.card.kind === 'write')
  const net = editRollupNetDiff(items)
  return {
    verb: anyRunning ? (hasCreate ? 'Writing' : 'Editing') : hasCreate ? 'Wrote' : 'Edited',
    countWord: hasCreate ? 'changes' : 'edits',
    count: items.length,
    additions: net?.additions ?? 0,
    deletions: net?.deletions ?? 0,
    failed,
    anyRunning
  }
}
