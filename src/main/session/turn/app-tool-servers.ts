// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import { sessionEngine } from '@shared/codex'
import type { AppToolServer, Ports } from '../../ports'
import { BROWSER_SERVER, OWN_BUS_SERVER, TERMINAL_SERVER } from '../../app-mcp-names'
import { browserToolServer, type BrowserToolDeps } from '../../browser/tools'
import { clip } from '../../browser/errors'
import { terminalCwd } from '../../terminal/terminal-cwd'
import { terminalToolServer, type TerminalToolDeps } from '../../terminal/tools'
import { diagramToolServer } from '../../app-mcp/diagram-server'
import { crossSessionServer } from '../messaging/cross-session-tools'
import { crossAgentToolServer } from '../cross-agent/cross-agent-tool'
import { readReplyToolServer } from '../lineage/read-reply-tool'
import type { CrossAgents } from '../cross-agent/cross-agents'
import { ScheduleCoreRef } from '../schedule/schedule-core'
import { scheduleToolServer } from '../schedule/schedule-tools'
import { codeReviewToolServer } from './code-review-tool'
import { nextStepToolServer } from './next-step-tool'
import { planToolServer } from './plan-tool'
import type { TurnConfigResolver } from './turn-config'
import type { TurnGates, TurnSeams } from './turn-seams'

const CARD_URL_CHARS = 1000

type SessionOf = (sessionId: string) => Session | undefined

export function appToolServers(
  seams: Pick<TurnSeams, 'messaging' | 'gates' | 'schedules'>,
  ports: Pick<Ports, 'browser' | 'terminals' | 'bashRules' | 'sessionStore' | 'projectStore' | 'transcripts' | 'enginePolicy'> &
    Partial<Pick<Ports, 'diagramValidator'>>,
  config: Pick<TurnConfigResolver, 'effectiveOptions'>,
  crossAgents?: Pick<CrossAgents, 'start'>
): AppToolServer[] {
  const schedules = scheduleToolServer({
    core: seams.schedules ?? new ScheduleCoreRef(),
    gate: { open: (...args) => seams.gates.schedules.open(...args) },
    note: (sessionId, note) => seams.gates.note(sessionId, note),
    sessions: ports.sessionStore,
    projects: ports.projectStore,
    config,
    policy: ports.enginePolicy
  })
  const replies = readReplyToolServer({ sessions: ports.sessionStore, transcripts: ports.transcripts, policy: ports.enginePolicy })
  const own = [schedules, nextStepToolServer(), planToolServer(), ...(crossAgents ? [crossAgentToolServer(crossAgents)] : []), replies, codeReviewToolServer()]
  const bus = own.reduce(
    joinServers,
    crossSessionServer(seams.messaging)
  )
  const session: SessionOf = (id) => ports.sessionStore.getSession(id)
  const modeOf = (id: string) => {
    const s = session(id)
    return s && config.effectiveOptions(s).permissionMode
  }
  const browser =
    ports.browser &&
    browserToolServer(ports.browser, {
      engineOf: (id) => {
        const s = session(id)
        return s ? sessionEngine(s) : 'claude'
      },
      modeOf,
      askSite: siteCard(seams.gates, session),
      askScript: scriptCard(seams.gates, session),
      askUpload: uploadCard(seams.gates, session)
    })
  const terminals =
    ports.terminals &&
    terminalToolServer(ports.terminals, {
      modeOf,
      projectOf: (id) => session(id)?.projectPath,
      rootOf: (id) => terminalCwd(ports.sessionStore, id),
      askTerminal: terminalCard(seams.gates, session),
      rules: ports.bashRules
    })
  if (terminals && process.env.E2E_HEADLESS === '1') (globalThis as { __e2eTerminalTools?: AppToolServer }).__e2eTerminalTools = terminals
  const diagram = ports.diagramValidator && diagramToolServer(ports.diagramValidator)
  const solo = { ...[nextStepToolServer(), planToolServer(), codeReviewToolServer()].reduce(joinServers), name: OWN_BUS_SERVER }
  return [bus, solo, ...(browser ? [browser] : []), ...(terminals ? [terminals] : []), ...(diagram ? [diagram] : [])]
}

function joinServers(first: AppToolServer, second: AppToolServer): AppToolServer {
  const owned = new Set(second.tools.map((t) => t.name))
  return {
    ...first,
    tools: [...first.tools, ...second.tools],
    call: (origin, tool, args, signal) => (owned.has(tool) ? second : first).call(origin, tool, args, signal)
  }
}

function siteCard(gates: TurnGates, sessionOf: SessionOf): BrowserToolDeps['askSite'] {
  return async (sessionId, ask, signal) => {
    const session = sessionOf(sessionId)
    const outcome = await gates.requestPermission(sessionId, session?.projectPath ?? '', {
      toolName: `mcp__${BROWSER_SERVER}__${ask.tool}`,
      input: { url: ask.url },
      signal: turnEnded(signal),
      approval: {
        approvalKind: 'browserSite',
        summary: ask.host,
        detail: clip(ask.url, CARD_URL_CHARS)
      }
    })
    if (outcome.decision !== 'allow') return 'deny'
    return outcome.scope === 'turn' || outcome.scope === 'session' ? outcome.scope : 'once'
  }
}

function scriptCard(gates: TurnGates, sessionOf: SessionOf): BrowserToolDeps['askScript'] {
  return async (sessionId, ask, signal) => {
    const outcome = await gates.requestPermission(sessionId, sessionOf(sessionId)?.projectPath ?? '', {
      toolName: `mcp__${BROWSER_SERVER}__javascript_tool`,
      input: { text: ask.code },
      signal: turnEnded(signal),
      approval: { approvalKind: 'browserScript', summary: ask.host, detail: ask.code }
    })
    return outcome.decision === 'allow' ? 'once' : 'deny'
  }
}

function uploadCard(gates: TurnGates, sessionOf: SessionOf): BrowserToolDeps['askUpload'] {
  return async (sessionId, ask, signal) => {
    const outcome = await gates.requestPermission(sessionId, sessionOf(sessionId)?.projectPath ?? '', {
      toolName: `mcp__${BROWSER_SERVER}__file_upload`,
      input: { paths: [...ask.paths] },
      signal: turnEnded(signal),
      approval: { approvalKind: 'browserUpload', summary: ask.host, detail: ask.paths.join('\n') }
    })
    return outcome.decision === 'allow' ? 'once' : 'deny'
  }
}

function terminalCard(gates: TurnGates, sessionOf: SessionOf): TerminalToolDeps['askTerminal'] {
  return async (sessionId, ask, signal) => {
    const outcome = await gates.requestPermission(sessionId, sessionOf(sessionId)?.projectPath ?? '', {
      toolName: `mcp__${TERMINAL_SERVER}__${ask.tool}`,
      input: ask.input,
      signal: turnEnded(signal),
      approval: {
        approvalKind: 'terminal',
        summary: ask.summary,
        detail: ask.detail,
        ...(ask.reason ? { reason: ask.reason } : {})
      }
    })
    return outcome.decision === 'allow' ? 'once' : 'deny'
  }
}

function turnEnded(signal: AbortSignal): AbortSignal {
  const ended = new AbortController()
  if (signal.aborted) ended.abort('turn-ended')
  else signal.addEventListener('abort', () => ended.abort('turn-ended'), { once: true })
  return ended.signal
}
