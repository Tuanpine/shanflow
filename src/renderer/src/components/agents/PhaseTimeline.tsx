// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useState } from 'react'
import type { WorkflowAgentProgress } from '@shared/protocol'
import type { SessionTask } from '../../store/types'
import { tokensShort } from '../lib/format'
import { FactDot } from '../lib/FactDot'
import { EqBars } from './bgGlyphs'
import { CheckGlyph, FailGlyph, PhaseAgents } from './PhaseAgents'
import {
  phaseSpineFills,
  workflowAgentRowStatus,
  workflowAgentsByPosition,
  type AgentRowStatus,
  type PhaseFill
} from '../../tasks/workflow-progress'
import { isTaskLive } from '../../tasks/task-status'

const ChevronGlyph = () => (
  <svg viewBox="0 0 24 24">
    <path d="M9 6l6 6-6 6" />
  </svg>
)

const SPLIT_WORD: Record<AgentRowStatus, string> = {
  done: 'done',
  run: 'running',
  queue: 'queued',
  fail: 'failed',
  skip: 'skipped',
  stop: 'stopped'
}

function PhaseSplit({
  agents,
  workflowLive
}: {
  agents: readonly WorkflowAgentProgress[]
  workflowLive: boolean
}) {
  const count = new Map<AgentRowStatus, number>()
  for (const a of agents) {
    const st = workflowAgentRowStatus(a, workflowLive)
    count.set(st, (count.get(st) ?? 0) + 1)
  }
  const shown = (st: AgentRowStatus) =>
    st === 'done' || (st === 'run' && workflowLive) || count.has(st)
  const parts = (Object.keys(SPLIT_WORD) as AgentRowStatus[]).filter(shown)
  return (
    <span className="ph-split">
      {parts.map((st, i) => (
        <Fragment key={st}>
          {i > 0 && <FactDot />}
          <span>
            {count.get(st) ?? 0} {SPLIT_WORD[st]}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

function PhaseMeta({
  fill,
  agents,
  workflowLive
}: {
  fill: PhaseFill
  agents: readonly WorkflowAgentProgress[]
  workflowLive: boolean
}) {
  if (agents.length === 0)
    return fill === 'todo' ? (
      <span className="ph-meta">
        <span className="waiting">Not reached</span>
      </span>
    ) : null
  if (fill === 'live')
    return (
      <span className="ph-meta">
        <PhaseSplit agents={agents} workflowLive={workflowLive} />
      </span>
    )
  const failed = agents.filter((a) => a.state === 'failed').length
  const tokens = agents.reduce((sum, a) => sum + (a.tokens ?? 0), 0)
  return (
    <span className="ph-meta">
      <span className="m">{agents.length === 1 ? '1 agent' : `${agents.length} agents`}</span>
      {failed > 0 && <span className="m">{failed} failed</span>}
      {tokens > 0 && <span className="m">{tokensShort(tokens)}</span>}
    </span>
  )
}

type PhaseNode = 'done' | 'run' | 'halt' | 'fail' | 'pend'

function phaseNode(
  fill: PhaseFill,
  agents: readonly WorkflowAgentProgress[],
  workflowLive: boolean
): PhaseNode {
  if (fill === 'todo') return 'pend'
  if (fill === 'live' && workflowLive) return 'run'
  if (agents.some((a) => a.state === 'failed')) return 'fail'
  return fill === 'live' ? 'halt' : 'done'
}

const NODE_MARK: Partial<Record<PhaseNode, () => React.JSX.Element>> = {
  done: CheckGlyph,
  run: EqBars,
  fail: FailGlyph
}

function PhaseHead({
  title,
  fill,
  node,
  index,
  agents,
  workflowLive
}: {
  title: string
  fill: PhaseFill
  node: PhaseNode
  index: number
  agents: readonly WorkflowAgentProgress[]
  workflowLive: boolean
}) {
  const Mark = NODE_MARK[node]
  return (
    <>
      <span className="node">
        <span className="ring">{Mark && <Mark />}</span>
      </span>
      <span className="ph-main">
        <span className="ph-top">
          <span className="ph-no">{String(index + 1).padStart(2, '0')}</span>
          <span className="ph-name">{title}</span>
        </span>
        <PhaseMeta fill={fill} agents={agents} workflowLive={workflowLive} />
      </span>
    </>
  )
}

function PhaseRow({
  title,
  fill,
  index,
  agents,
  workflowLive,
  completed,
  at,
  open,
  onToggle,
  onOpenAgent
}: {
  title: string
  fill: PhaseFill
  index: number
  agents: readonly WorkflowAgentProgress[]
  workflowLive: boolean
  completed: boolean
  at: number | undefined
  open: boolean
  onToggle: () => void
  onOpenAgent: (index: number) => void
}) {
  const node = phaseNode(fill, agents, workflowLive)
  const head = (
    <PhaseHead
      title={title}
      fill={fill}
      node={node}
      index={index}
      agents={agents}
      workflowLive={workflowLive}
    />
  )
  return (
    <div className={`phase ${node}${open ? ' open' : ''}`}>
      {agents.length > 0 ? (
        <button className="ph-head" onClick={onToggle}>
          {head}
          <span className="ph-chev">
            <ChevronGlyph />
          </span>
        </button>
      ) : (
        <div className="ph-head">{head}</div>
      )}
      {agents.length > 0 && (
        <PhaseAgents
          agents={agents}
          workflowLive={workflowLive}
          completed={completed}
          at={at}
          onOpen={onOpenAgent}
        />
      )}
    </div>
  )
}

export function PhaseTimeline({
  task,
  phases,
  at,
  onOpenAgent
}: {
  task: SessionTask | undefined
  phases: readonly string[]
  at: number | undefined
  onOpenAgent: (index: number) => void
}) {
  const [toggled, setToggled] = useState<Record<number, boolean>>({})
  if (phases.length === 0) return null
  const fills = phaseSpineFills(task, phases)
  const byPosition = workflowAgentsByPosition(task)
  const workflowLive = isTaskLive(task)
  const completed = task?.status === 'completed'
  return (
    <div className="phases">
      {phases.map((title, i) => {
        const agents = byPosition.get(i) ?? []
        return (
          <PhaseRow
            key={i}
            title={title}
            fill={fills[i]!}
            index={i}
            agents={agents}
            workflowLive={workflowLive}
            completed={completed}
            at={at}
            open={toggled[i] ?? fills[i] === 'live'}
            onToggle={() => setToggled((t) => ({ ...t, [i]: !(t[i] ?? fills[i] === 'live') }))}
            onOpenAgent={onOpenAgent}
          />
        )
      })}
    </div>
  )
}
