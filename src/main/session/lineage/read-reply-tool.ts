// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { z } from 'zod'
import { sessionRoot, type HistoryPage, type Session } from '@shared/protocol'
import { GIST_CUT } from '@shared/nesting'
import type { AppToolDef, AppToolServer, EnginePolicy, Ports } from '../../ports'
import { reachRefusal, sessionRef } from '../session-lookup'
import { MESSAGE_BUS_SERVER } from '../../app-mcp-names'

export const READ_REPLY_MAX_CHARS = 60_000

const READ_REPLY_SHAPE = {
  session: z.string().describe("The session's id, as its report gives it"),
  starts_with: z
    .string()
    .optional()
    .describe('The first words of the report you want, copied from it. Needed only when the session has replied again since that report')
}

export const READ_REPLY_TOOLS: readonly AppToolDef[] = [
  {
    name: 'read_session_reply',
    description:
      `Read the whole of the last reply of a session you started (a nested session). Its report gives only the start of that reply, and a cut report ends with "${GIST_CUT.trim()}"; call this when you need the rest, e.g. findings it wrote out in full. \`session\` is the session id from its report. When the session has replied again since that report, give \`starts_with\` too.`,
    shape: READ_REPLY_SHAPE,
    annotations: { title: 'Read session reply', readOnlyHint: true, openWorldHint: false }
  }
]

export interface ReadReplyDeps {
  sessions: Pick<Ports['sessionStore'], 'getSession'>
  transcripts: Pick<Ports['transcripts'], 'getHistory'>
  policy?: Pick<EnginePolicy, 'refusal'> | undefined
}

const words = (text: string): string =>
  text.replace(/^> ?/gm, '').replace(GIST_CUT.trim(), '').replace(/\s+/g, ' ').trim()

function findReply(page: HistoryPage, start: string): string | undefined {
  const want = words(start)
  for (let i = page.items.length - 1; i >= 0; i--) {
    const it = page.items[i]
    if (it?.kind === 'assistant' && !it.compact && it.text.trim() && words(it.text).startsWith(want)) return it.text.trim()
  }
  return undefined
}

function capped(text: string): string {
  if (text.length <= READ_REPLY_MAX_CHARS) return text
  return `${text.slice(0, READ_REPLY_MAX_CHARS)}\n\n(cut at ${READ_REPLY_MAX_CHARS.toLocaleString('en-US')} characters; the rest is in that session)`
}

async function readReply(deps: ReadReplyDeps, origin: string, id: string, start = ''): Promise<string> {
  const caller = deps.sessions.getSession(origin)
  const child: Session | undefined = deps.sessions.getSession(id.trim())
  const refusal =
    caller && (child ? deps.policy?.refusal(sessionRef(caller), sessionRef(child), 'message') : reachRefusal(deps.policy, caller, 'message'))
  if (refusal) return refusal
  if (!child || child.parentId !== origin) return `Error: ${JSON.stringify(id)} isn't a session you started. Use the session id from its report.`
  if (!child.agentSessionId) return 'That session has no reply yet.'
  const page = await deps.transcripts.getHistory(sessionRoot(child), child.agentSessionId, words(start) ? { all: true } : { tail: true })
  const reply = findReply(page, start)
  if (reply) return capped(reply)
  return words(start) ? 'No reply of that session starts with those words. Copy them from the start of its report.' : 'That session has no reply yet.'
}

export function readReplyToolServer(deps: ReadReplyDeps): AppToolServer {
  const call: AppToolServer['call'] = async (origin, tool, args) => {
    if (tool !== 'read_session_reply') return `Error: unknown tool "${tool}" on ${MESSAGE_BUS_SERVER}.`
    const a = z.object(READ_REPLY_SHAPE).safeParse(args)
    return a.success ? readReply(deps, origin, a.data.session, a.data.starts_with) : `Error: invalid arguments for ${tool}.`
  }
  return { name: MESSAGE_BUS_SERVER, tools: READ_REPLY_TOOLS, call }
}
