// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  asSessionId,
  type AgentEngine,
  type EngineUnavailableReason,
  type FamilyRelation,
  type NestKind,
  type PermissionMode,
  type ReviewTarget,
  type Session,
  type SessionId,
  type StartRecord
} from './protocol'
import { ENGINE_NAME, ENGINE_NAMES_RE, engineByName } from './engines'

export const MAX_START_TASKS = 5
export const GIST_MAX_CHARS = 1200
export const GIST_CUT = ' …(the rest is in that session)'

const TITLE_MAX = 80

export const SEND_ASK = 'send a message'
export const startAsk = (open: number): string => (open > 1 ? `start ${open} sessions` : 'start a session')

type Lineage = Pick<Session, 'id' | 'parentId'>

export function familyRelation(from: Lineage, to: Lineage): FamilyRelation | undefined {
  if (to.parentId === from.id) return 'child'
  if (from.parentId === to.id) return 'parent'
  return undefined
}

export function childrenOf<S extends Pick<Session, 'parentId' | 'createdAt'>>(sessions: readonly S[], parentId: string): S[] {
  return sessions.filter((s) => s.parentId === parentId).sort((a, b) => a.createdAt - b.createdAt)
}

export function startTitle(raw: string, index: number): string {
  const t = raw.replace(/["()]/g, '').replace(/\s+/g, ' ').trim()
  if (!t) return `Task ${index + 1}`
  return t.length > TITLE_MAX ? `${t.slice(0, TITLE_MAX - 1).trimEnd()}…` : t
}

const MODE_WORD: Record<PermissionMode, string> = {
  default: 'ask',
  acceptEdits: 'accept edits',
  plan: 'plan',
  auto: 'auto',
  bypass: 'bypass'
}

export function accessWord(kind: NestKind, mode: PermissionMode): string {
  return kind === 'review' ? 'read-only' : MODE_WORD[mode]
}

const BRANCH_CHARS = /^[A-Za-z0-9._/-]{1,200}$/

export function isSafeBranchName(name: string): boolean {
  if (!BRANCH_CHARS.test(name)) return false
  if (name.startsWith('-') || name.startsWith('/') || name.endsWith('/') || name.endsWith('.')) return false
  if (name.includes('..') || name.includes('//')) return false
  return name.split('/').every((part) => !part.startsWith('.') && !part.endsWith('.lock'))
}

export function isCommitSha(sha: string): boolean {
  return /^[0-9a-f]{7,40}$/i.test(sha)
}

export function isSafeReviewTarget(target: ReviewTarget): boolean {
  if (target.kind === 'base-branch') return isSafeBranchName(target.branch)
  if (target.kind === 'commit') return isCommitSha(target.sha)
  return true
}

export type NotStartedWhy = { kind: 'declined' } | { kind: 'ended' } | { kind: 'failed'; message: string }

export type StartResultLine =
  | { verb: 'started'; title: string; childId: SessionId; engine: AgentEngine; access: string }
  | { verb: 'here'; title: string; brief: string }
  | { verb: 'not-started'; title: string; why: NotStartedWhy }

const REPORTS_BACK =
  "It works on its own and reports back to you here each time its turn ends. Don't wait for it, poll it or ask it to report: at most one line on how you'll hear back, then carry on, or end your turn as usual (the wrap-up rules still apply)."
const pullsBack = (childId: SessionId): string =>
  `It works on its own. Its reports show to the user, not to you: call read_session_reply with session ${childId} when you need its result.`
const DO_IT_HERE = 'The user wants you to do this task yourself, in this session; its brief is below.'
const WHY_TEXT: Record<Exclude<NotStartedWhy['kind'], 'failed'>, string> = {
  declined: "the user declined. Don't start it again, wait for it, or do it here unless they ask you to.",
  ended: 'the call ended before the user decided.'
}
export const UNAVAILABLE_WHY: Record<EngineUnavailableReason, string> = {
  missing: "it isn't installed",
  'signed-out': "it's signed out",
  limit: "it's past its usage limit",
  'not-for-agents': "it can't be started by other agents"
}

const AGY_SWITCH = "unless Other agents is on in Settings › Antigravity"

export const AGY_REFUSAL = {
  reach: `Antigravity sessions can't be started or messaged by other agents ${AGY_SWITCH}. Open the session yourself and type there.`,
  delegate: `Antigravity can't be used as a sub-agent or scheduled from another agent ${AGY_SWITCH}.`,
  caller: `Antigravity works on its own. It can't message or start other sessions ${AGY_SWITCH}.`
} as const

export function unavailableNote(engine: AgentEngine, reason: EngineUnavailableReason): string {
  return `Note: ${ENGINE_NAME[engine]} isn't available here — ${UNAVAILABLE_WHY[reason]}.`
}

function whyText(why: NotStartedWhy): string {
  if (why.kind !== 'failed') return WHY_TEXT[why.kind]
  return `it couldn't start: ${why.message.replace(/\s+/g, ' ').trim().replace(/\.+$/, '')}.`
}

function recordLine(line: StartResultLine, pulled: boolean): string {
  switch (line.verb) {
    case 'started':
      return `Started "${line.title}" as session ${line.childId} (${ENGINE_NAME[line.engine]} · ${line.access}). ${pulled ? pullsBack(line.childId) : REPORTS_BACK}`
    case 'here':
      return `Doing it here: "${line.title}". ${DO_IT_HERE}`
    case 'not-started':
      return `Not started: "${line.title}" — ${whyText(line.why)}`
  }
}

const quoted = (text: string): string =>
  text
    .trim()
    .split('\n')
    .map((l) => `> ${l}`)
    .join('\n')

export function startResultText(lines: readonly StartResultLine[], notes: readonly string[] = [], pulled = false): string {
  const briefs = lines.flatMap((l) => (l.verb === 'here' ? [`Brief for "${l.title}":\n${quoted(l.brief)}`] : []))
  return [[...lines.map((l) => recordLine(l, pulled)), ...notes].join('\n'), ...briefs].join('\n\n')
}

const STARTED_RE = new RegExp(`^Started "([^"]*)" as session (\\S+) \\((${ENGINE_NAMES_RE}) · ([^)]*)\\)\\.`)
const HERE_RE = /^Doing it here: "([^"]*)"\./
const NOT_STARTED_RE = /^Not started: "([^"]*)"/

function startRecord(line: string, index: number): StartRecord | undefined {
  const started = STARTED_RE.exec(line)
  if (started) {
    const [, title = '', childId = '', engine, access] = started
    return { index, title, verb: 'started', childId: asSessionId(childId), engine: engineByName(engine ?? '') ?? 'claude', access }
  }
  const here = HERE_RE.exec(line)
  if (here) return { index, title: here[1] ?? '', verb: 'here' }
  const not = NOT_STARTED_RE.exec(line)
  return not ? { index, title: not[1] ?? '', verb: 'not-started' } : undefined
}

export function parseStartResult(text: string): StartRecord[] {
  const records: StartRecord[] = []
  for (const line of text.split('\n')) {
    const record = startRecord(line, records.length)
    if (record) records.push(record)
  }
  return records
}
