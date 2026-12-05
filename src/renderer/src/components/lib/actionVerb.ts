// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard, ActionKind } from '@shared/protocol'
import { classify } from '@shared/tool-kind'
import type { ThreadItem } from '../../store/types'
import { leafName } from './uniqueSuffix'

type ActionItem = Extract<ThreadItem, { role: 'action' }>

export function verb(kind: ActionKind): string {
  switch (kind) {
    case 'read':
      return 'Read'
    case 'search':
      return 'Searched'
    case 'edit':
      return 'Edited'
    case 'write':
      return 'Wrote'
    case 'bash':
      return 'Ran'
    case 'web':
      return 'Fetched'
    case 'task':
      return 'Sub-agent'
    case 'skill':
      return 'Skill'
    case 'message':
      return 'Message'
    default:
      return 'Ran'
  }
}

export function gerund(kind: ActionKind): string {
  switch (kind) {
    case 'read':
      return 'Reading'
    case 'search':
      return 'Searching'
    case 'edit':
      return 'Editing'
    case 'write':
      return 'Writing'
    case 'bash':
      return 'Running'
    case 'web':
      return 'Fetching'
    case 'task':
      return 'Delegating'
    case 'skill':
      return 'Running'
    case 'message':
      return 'Messaging'
    default:
      return 'Working on'
  }
}

export function target(card: ActionCard): string {
  if (
    card.kind === 'bash' ||
    card.kind === 'skill' ||
    card.kind === 'task' ||
    card.kind === 'message' ||
    card.kind === 'other'
  )
    return STOP_TOOLS.has(card.tool ?? '') ? card.subtitle.replace(/^stop /, '') : card.subtitle
  if (card.kind === 'web') {
    try {
      return new URL(card.subtitle).hostname || card.subtitle
    } catch {
      return card.subtitle
    }
  }
  if (card.kind === 'search') return searchTarget(card)
  return leafName(card.subtitle)
}

const STOP_TOOLS = new Set(['TaskStop', 'KillBash', 'KillShell'])

const GREP_IN = '" in '

function searchTarget(card: ActionCard): string {
  const s = card.subtitle
  if (card.tool === 'Glob') return s.split('/').pop() || s
  const cut = s.lastIndexOf(GREP_IN) + GREP_IN.length
  return cut < GREP_IN.length ? s : s.slice(0, cut) + leafName(s.slice(cut))
}

const TOOL_VERBS: Record<string, { doing: string; done: string }> = {
  WebSearch: { doing: 'Searching', done: 'Searched' },
  ToolSearch: { doing: 'Loading', done: 'Loaded' },
  Monitor: { doing: 'Watching', done: 'Watched' },
  Workflow: { doing: 'Running workflow', done: 'Ran workflow' },
  ImageGeneration: { doing: 'Generating image', done: 'Generated image' },
  TaskStop: { doing: 'Stopping', done: 'Stopped' },
  KillBash: { doing: 'Stopping', done: 'Stopped' },
  KillShell: { doing: 'Stopping', done: 'Stopped' },
  BashOutput: { doing: 'Reading', done: 'Read' },
  TaskOutput: { doing: 'Reading', done: 'Read' },
  Artifact: { doing: 'Publishing', done: 'Published' },
  ScheduleWakeup: { doing: 'Scheduling', done: 'Scheduled' },
  CronCreate: { doing: 'Scheduling', done: 'Cron +' },
  CronDelete: { doing: 'Cancelling', done: 'Cron −' },
  CronList: { doing: 'Listing', done: 'Listed' },
  ReportFindings: { doing: 'Reporting', done: 'Reported' },
  RefreshMcpTools: { doing: 'Refreshing', done: 'Refreshed MCP' },
  PushNotification: { doing: 'Triggering', done: 'Triggered' },
  RemoteTrigger: { doing: 'Triggering', done: 'Triggered' },
  DesignSync: { doing: 'Syncing', done: 'Synced' }
}

const NAME_VERBS: Record<string, { doing: string; done: string }> = {
  Question: { doing: 'Asking', done: 'Asked' },
  'Plan mode': { doing: 'Entering', done: 'Entered' },
  Plan: { doing: 'Proposing', done: 'Proposed' },
  Browser: { doing: 'Browser', done: 'Browser' },
  Chrome: { doing: 'Chrome', done: 'Chrome' }
}

export function verbsForCard(card: ActionCard): { doing: string; done: string } {
  const byTool = card.tool ? TOOL_VERBS[card.tool] : undefined
  return byTool ?? NAME_VERBS[card.name] ?? { doing: gerund(card.kind), done: verb(card.kind) }
}

export function toolDoing(toolName: string): string {
  return TOOL_VERBS[toolName]?.doing ?? gerund(classify(toolName))
}

export function progressPhrase(card: ActionCard, max = 42): string {
  const t = target(card)
  const short = t.length > max ? t.slice(0, max - 1) + '…' : t
  return `${verbsForCard(card).doing} ${short}`.trim()
}

export const WIDE_PHRASE = 200

export function clip(s: string, n = 48): string {
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

function bashObject(title: string): string {
  const stripped = title.replace(/^(?:run(?:ning|s)?|ran)\b[\s:]*/i, '').trim()
  return stripped || title
}

const FILE_KINDS = new Set<ActionKind>(['read', 'edit', 'write'])

export function narrateAction(item: ActionItem): string {
  const { card } = item
  if (card.kind === 'bash') {
    const title = (item.summaryText ?? card.subtitle ?? '').trim()
    return title ? `Running ${clip(bashObject(title))}` : 'Running…'
  }
  const doing = verbsForCard(card).doing
  if (card.kind === 'task') {
    const name = target(card).trim()
    return name ? `${doing} ${clip(name)}…` : `${doing}…`
  }
  const obj = target(card).trim()
  return obj ? `${doing} ${clip(obj)}` : `${doing}…`
}

export function liveVerb(items: ThreadItem[] | undefined): string | null {
  if (!items) return null
  const running: ActionItem[] = []
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]
    if (!it) continue
    if (it.role === 'user') break
    if (it.role === 'action' && it.card.status === 'running' && !it.card.parentId) running.push(it)
  }
  if (running.length === 0) return null
  if (running.length >= 2) {
    const kind = running[0]!.card.kind
    const oneKind = running.every((r) => r.card.kind === kind)
    if (oneKind && FILE_KINDS.has(kind)) return `${gerund(kind)} ${running.length} files…`
  }
  return narrateAction(running[0]!)
}
