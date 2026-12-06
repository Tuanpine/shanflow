// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z, type ZodRawShape } from 'zod'
import type { AgentEngine, NestKind, ReviewTarget } from '@shared/protocol'
import { enginesWith } from '@shared/engines'
import { MAX_START_TASKS, isCommitSha, isSafeBranchName } from '@shared/nesting'
import type { AppToolDef, AppToolServer, PeerSendOptions } from '../../ports'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'

export interface AgentSessionRow {
  id: string
  title: string
  lastActive: number
}

export interface StartRequest {
  title: string
  kind: NestKind
  brief: string
  engine?: AgentEngine | undefined
  model?: string | undefined
  effort?: 'low' | 'medium' | 'high' | 'extra' | undefined
  target?: ReviewTarget | undefined
}

export interface CrossSessionSends {
  listSessionsForAgent(fromSessionId: string, query?: string): AgentSessionRow[]
  sendMessage(fromSessionId: string, target: string, message: string, options?: PeerSendOptions): Promise<string>
  startSessions(fromSessionId: string, requests: StartRequest[], signal: AbortSignal): Promise<string>
}

export type SessionStarts = Pick<CrossSessionSends, 'startSessions'>

const LIST_SHAPE = { query: z.string().optional().describe('Optional fuzzy filter over session titles') }

const SEND_SHAPE = {
  target: z
    .string()
    .describe(
      "The target session's id when you have it (from list_sessions or an incoming message), else its name (this project or a linked one)"
    ),
  message: z.string().describe('The full message text to deliver'),
  title: z
    .string()
    .optional()
    .describe('A short headline (3-8 words) both sessions see as the message title, e.g. "Schema migration landed"'),
  needs_response: z
    .boolean()
    .optional()
    .describe(
      "true when you're waiting on their answer or result — they're asked to reply when done. false when it's for their information and no reply is needed. Leave it out if neither fits."
    )
}

const REVIEW_TARGET = z.object({
  kind: z
    .enum(['uncommitted', 'base_branch', 'commit'])
    .describe(
      "uncommitted: the uncommitted changes in this folder (the default). base_branch: this branch's commits since it left `branch`. commit: the single commit `sha`."
    ),
  branch: z.string().optional().describe('For base_branch: the branch to compare against, e.g. "main"'),
  sha: z.string().optional().describe('For commit: the commit hash (7-40 hex characters)')
})

const START_TASK = z.object({
  title: z
    .string()
    .describe('A short name for the task (3-8 words, under 60 characters), e.g. "Review the login redirect fix". Shown on the card and as the session\'s name.'),
  kind: z
    .enum(['task', 'review'])
    .describe(
      'review: check changes without editing anything. It runs read-only in this folder and is pointed at `review_target` (the uncommitted changes unless you set it). task: anything else, including read-only research or analysis (say in the brief if it must not change files).'
    ),
  brief: z
    .string()
    .describe(
      "The brief, all the new session gets: the task, the files or area, what done looks like, and the goals, decisions and constraints so far that it needs, in your own words for someone who hasn't seen this conversation. Give file paths from the repo root, never absolute: the user may give the session a worktree of its own. Put paths and code identifiers in backticks."
    ),
  engine: z.enum(enginesWith((c) => c.nests) as [AgentEngine, ...AgentEngine[]]).optional().describe('Which agent runs it. Leave it out to use the same as this session.'),
  model: z
    .string()
    .optional()
    .describe(
      "A model id for that engine, only if a specific one matters, e.g. a cheaper one for mechanical or read-only work. Leave it out to use this session's model (same engine) or that engine's default."
    ),
  effort: z
    .enum(['low', 'medium', 'high', 'extra'])
    .optional()
    .describe("Reasoning effort. Leave it out to use this session's effort (same engine) or that engine's default."),
  review_target: REVIEW_TARGET.optional().describe('For a review: what to look at. Leave it out for the uncommitted changes.')
})

const START_SHAPE = {
  tasks: z.array(START_TASK).min(1).max(MAX_START_TASKS).describe('One task per nested session; several are offered together on one card')
}

export const CROSS_SESSION_TOOLS: readonly AppToolDef[] = [
  {
    name: 'list_sessions',
    description:
      'List other sessions you can message (this project, plus any projects linked to it) to find a target. Returns candidates with id, title, and lastActive. Fuzzy-match the title yourself, then call send_message_to_session with its id.',
    shape: LIST_SHAPE,
    annotations: { title: 'List sessions', readOnlyHint: true, openWorldHint: false }
  },
  {
    name: 'send_message_to_session',
    description:
      "Message ANOTHER session — in this project, or in a project linked to it (to notify, hand off to, or ask it something). Call this ONCE with the full message text — there are no files to write; we record it durably and deliver it directly to the recipient. The user confirms each send unless they trust that session; a session you started, or the one that started you, needs no confirm. `target` is the other session's id, or its name (if the name matches several sessions or none, the user picks). Related points usually fit in one message, and a reply that only acknowledges isn't needed.",
    shape: SEND_SHAPE,
    annotations: { title: 'Send message to session', openWorldHint: false }
  },
  {
    name: 'start_session',
    description:
      'Start a nested session for a task of its own while you stay with the user (when: see "Nested sessions" in your instructions). A nested session is a real, separate session; the user can open it, talk to it and stop it. Each call shows the user a card with your title and brief and waits for their answer, per task: Start (with the engine, model and folder they confirm), Do it here (the result gives you the brief to do in this session), or Cancel. Pass several independent tasks in one call to offer them together. A started session works on its own and reports back to you here each time its turn ends, so don\'t wait for it, poll it or ask it to report. The brief is all it gets: it starts with none of this conversation. A nested session can\'t start nested sessions of its own. The result says, per task, whether it started (with its session id), that you should do it here (with its brief), or that it wasn\'t started and why.',
    shape: START_SHAPE,
    annotations: { title: 'Start nested session', openWorldHint: false }
  }
]

function parsed<S extends ZodRawShape>(shape: S, args: Record<string, unknown>): z.infer<z.ZodObject<S>> | null {
  const result = z.object(shape).safeParse(args)
  return result.success ? result.data : null
}

const badArgs = (tool: string): string => `Error: invalid arguments for ${tool}.`

type StartTaskArgs = z.infer<typeof START_TASK>
type TargetArgs = z.infer<typeof REVIEW_TARGET>

function reviewTarget(t: TargetArgs | undefined): ReviewTarget | string {
  if (!t || t.kind === 'uncommitted') return { kind: 'uncommitted' }
  if (t.kind === 'base_branch') {
    const branch = t.branch ?? ''
    return isSafeBranchName(branch) ? { kind: 'base-branch', branch } : `review_target.branch ${JSON.stringify(branch)} isn't a valid branch name`
  }
  const sha = t.sha ?? ''
  return isCommitSha(sha) ? { kind: 'commit', sha } : `review_target.sha ${JSON.stringify(sha)} isn't a commit hash (7-40 hex characters)`
}

function startRequests(tasks: StartTaskArgs[]): StartRequest[] | string {
  const requests: StartRequest[] = []
  for (const t of tasks) {
    const target = t.kind === 'review' ? reviewTarget(t.review_target) : undefined
    if (typeof target === 'string') return `Error: ${target}. Nothing was started.`
    const { title, kind, brief, engine, model, effort } = t
    requests.push({ title, kind, brief, engine, model, effort, ...(target ? { target } : {}) })
  }
  return requests
}

export function crossSessionServer(sends: CrossSessionSends): AppToolServer {
  const call: AppToolServer['call'] = async (origin, tool, args, signal) => {
    if (tool === 'list_sessions') {
      const a = parsed(LIST_SHAPE, args)
      return a ? JSON.stringify(sends.listSessionsForAgent(origin, a.query)) : badArgs(tool)
    }
    if (tool === 'send_message_to_session') {
      const a = parsed(SEND_SHAPE, args)
      if (!a) return badArgs(tool)
      return sends.sendMessage(origin, a.target, a.message, { title: a.title, needsResponse: a.needs_response, signal })
    }
    if (tool === 'start_session') {
      const a = parsed(START_SHAPE, args)
      if (!a) return badArgs(tool)
      const requests = startRequests(a.tasks)
      return typeof requests === 'string' ? requests : sends.startSessions(origin, requests, signal)
    }
    return `Error: unknown tool "${tool}" on ${MESSAGE_BUS_SERVER}.`
  }
  return { name: MESSAGE_BUS_SERVER, tools: CROSS_SESSION_TOOLS, call }
}
