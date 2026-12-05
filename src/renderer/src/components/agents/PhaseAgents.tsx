// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WorkflowAgentProgress } from '@shared/protocol'
import { agentFigures, STATUS_WORD, workflowAgentRowStatus, type AgentRowStatus } from '../../tasks/workflow-progress'
import { EqBars } from './bgGlyphs'
import { FactDot } from '../lib/FactDot'

export const CheckGlyph = () => (
  <svg viewBox="0 0 24 24">
    <path d="M5 13l4 4L19 7" />
  </svg>
)
export const FailGlyph = () => (
  <svg viewBox="0 0 24 24">
    <path d="M12 3.2 22 20.5H2z" />
    <path className="bang" d="M12 9.6v4.6M12 17.3v.01" />
  </svg>
)
export const RingGlyph = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="8" />
  </svg>
)
const SkipGlyph = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="8" />
    <path d="M6.4 17.6 17.6 6.4" />
  </svg>
)

const ROW_CLASS: Partial<Record<AgentRowStatus, string>> = {
  queue: 'queued',
  fail: 'failed',
  skip: 'skipped',
  stop: 'stopped'
}

export function StatusMark({ st }: { st: AgentRowStatus }) {
  switch (st) {
    case 'run':
      return <EqBars />
    case 'done':
      return <CheckGlyph />
    case 'fail':
      return <FailGlyph />
    case 'skip':
      return <SkipGlyph />
    case 'stop':
      return <span className="sq" />
    case 'queue':
      return <RingGlyph />
  }
}

export const EARLIER_RUN = 'earlier run'

function AgentRow({
  agent,
  workflowLive,
  completed,
  at,
  onOpen
}: {
  agent: WorkflowAgentProgress
  workflowLive: boolean
  completed: boolean | undefined
  at: number | undefined
  onOpen: (index: number) => void
}) {
  const st = workflowAgentRowStatus(agent, workflowLive, completed)
  const word = STATUS_WORD[st]
  const { tokens, tools, time } = agentFigures(agent, st, at)
  const lineTail = [
    tokens,
    tools !== undefined ? `${tools} ${tools === 1 ? 'tool' : 'tools'}` : undefined,
    time,
    agent.cached ? EARLIER_RUN : undefined
  ].filter((p): p is string => p !== undefined)
  const why = st === 'fail' ? agent.error : undefined
  const rowClass = ROW_CLASS[st]
  const cells = (
    <>
      <span className="ag-name">
        <span className={`mk st-${st}`} aria-hidden="true">
          <StatusMark st={st} />
        </span>
        <span className="lbl">{agent.label}</span>
      </span>
      <span className={`ag-st st-${st}`}>{word}</span>
      <span className="ag-num">{tokens ?? '—'}</span>
      <span className="ag-num">{tools ?? '—'}</span>
      <span className="ag-num">{time ?? '—'}</span>
      <span className="ag-line">
        <span className="w">{word}</span>
        {lineTail.map((p, i) => (
          <span key={i}>
            <FactDot />
            {p}
          </span>
        ))}
      </span>
      {why && (
        <span className="ag-why" data-tip={why}>
          {why.split('\n')[0]}
        </span>
      )}
    </>
  )
  const className = rowClass ? `ag-r ${rowClass}` : 'ag-r'
  if (agent.agentId === undefined) return <div className={className}>{cells}</div>
  const label = `${agent.label}, ${word.toLowerCase()}${why ? `: ${why.split('\n')[0]}` : ''}`
  return (
    <button type="button" className={className} aria-label={label} onClick={() => onOpen(agent.index)}>
      {cells}
    </button>
  )
}

export function PhaseAgents({
  agents,
  workflowLive,
  completed,
  at,
  onOpen
}: {
  agents: readonly WorkflowAgentProgress[]
  workflowLive: boolean
  completed?: boolean
  at: number | undefined
  onOpen: (index: number) => void
}) {
  return (
    <div className="agents">
      <div className="ag-h">
        <span>Agent</span>
        <span>Status</span>
        <span>Tokens</span>
        <span>Tools</span>
        <span>Time</span>
      </div>
      {agents.map((a) => (
        <AgentRow
          key={a.index}
          agent={a}
          workflowLive={workflowLive}
          completed={completed}
          at={at}
          onOpen={onOpen}
        />
      ))}
    </div>
  )
}
