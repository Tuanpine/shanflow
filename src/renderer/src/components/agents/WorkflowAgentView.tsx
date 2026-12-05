// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState, type ReactNode } from 'react'
import type { WorkflowAgentProgress } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../store'
import { fetchWorkflowAgentRun } from '../../store/helpers'
import type { SessionTask } from '../../store/types'
import { MarkdownText, renderItems } from '../thread'
import { useNow } from '../lib/useNow'
import { Dot, FactGap } from '../lib/FactDot'
import { delegatedPrompt, returnedBy, returnedResult, transcriptItems } from '../../tasks/task-transcript'
import { DelegatedTask } from './DelegatedTask'
import { EARLIER_RUN, StatusMark } from './PhaseAgents'
import { useSubAgentEffort } from './useSubAgentEffort'
import {
  agentFigures,
  STATUS_WORD,
  wfModelLabel,
  workflowAgentRowStatus,
  type AgentRowStatus
} from '../../tasks/workflow-progress'
import { isTaskLive } from '../../tasks/task-status'

function useAgentRun(agent: WorkflowAgentProgress): ThreadItem[] | undefined {
  const activeId = useStore((s) => s.activeId)
  const [read, setRead] = useState<{ version: string; items: ThreadItem[] }>()
  const { agentId } = agent
  const version = `${agent.state}:${agent.tokens ?? 0}:${agent.toolCalls ?? 0}`
  useEffect(() => {
    if (!activeId || !agentId) return
    let current = true
    void fetchWorkflowAgentRun(activeId, agentId).then((items) => {
      if (current) setRead({ version, items })
    })
    return () => {
      current = false
    }
  }, [activeId, agentId, version])
  return read?.items
}

function useRanOn(agent: WorkflowAgentProgress): { model: string | undefined; effort: string | undefined } {
  const supportedModels = useStore((s) => s.supportedModels)
  const model = agent.model ? wfModelLabel(agent.model, supportedModels) : undefined
  return { model, effort: useSubAgentEffort(agent.agentId, `${agent.state}:${agent.tokens ?? 0}`) }
}

function Metric({ cap, v }: { cap: string; v: string | undefined }) {
  if (!v) return null
  return (
    <div className="metric">
      <span className="cap">{cap}</span>
      <span className="v">{v}</span>
    </div>
  )
}

function DockFact({ v, unit = '' }: { v: string | undefined; unit?: string }) {
  if (!v) return null
  return <span className="sd-v">{v + unit}</span>
}

function AgentVitals({
  agent,
  st,
  at
}: {
  agent: WorkflowAgentProgress
  st: AgentRowStatus
  at: number | undefined
}) {
  const word = STATUS_WORD[st]
  const { tokens, tools, time } = agentFigures(agent, st, at)
  const { model, effort } = useRanOn(agent)
  const spend = !agent.cached
  const place = agent.cached ? EARLIER_RUN : time
  const state = (
    <>
      <span className={`mk st-${st}`} aria-hidden="true">
        <StatusMark st={st} />
      </span>
      <span className="lw">{word}</span>
      {place && (
        <span className="el">
          <Dot />
          <FactGap />
          {place}
        </span>
      )}
    </>
  )
  return (
    <>
      <section className="strip">
        <div className="liveblk">{state}</div>
        <Metric cap="Model" v={model} />
        <Metric cap="Effort" v={effort} />
        {spend && (
          <>
            <div className="metric">
              <span className="cap">Tokens</span>
              <span className="v">{tokens ?? '—'}</span>
            </div>
            <div className="metric">
              <span className="cap">Tools</span>
              <span className="v">{tools ?? '—'}</span>
            </div>
          </>
        )}
      </section>
      <section className="strip-dock">
        <div className="sd-r1">{state}</div>
        <div className="sd-r2">
          <DockFact v={model} />
          <DockFact v={effort} unit=" effort" />
          {spend && (
            <>
              <span className="sd-v">
                <b>{tokens ?? '—'}</b> tokens
              </span>
              <span className="sd-v">
                <b>{tools ?? '—'}</b> {tools === 1 ? 'tool' : 'tools'}
              </span>
            </>
          )}
        </div>
      </section>
    </>
  )
}

function Returned({ head, children }: { head: string; children: ReactNode }) {
  return (
    <div className="bt-response">
      <div className="bt-response-head">
        <span className="eyebrow">{head}</span>
      </div>
      <div className="bt-response-body">{children}</div>
    </div>
  )
}

function agentReading(run: ThreadItem[] | undefined, agent: WorkflowAgentProgress, st: AgentRowStatus) {
  const steps = transcriptItems(run)
  const result = st === 'done' ? (returnedResult(run) ?? agent.resultPreview) : undefined
  const last = steps[steps.length - 1]
  const echoed = result !== undefined && returnedBy(last) === result
  return {
    prompt: delegatedPrompt(run) ?? agent.promptPreview,
    shown: echoed ? steps.slice(0, -1) : steps,
    result,
    why: st === 'fail' ? agent.error : undefined
  }
}

function AgentSteps({ shown, running, ended }: { shown: ThreadItem[]; running: boolean; ended: boolean }) {
  if (shown.length > 0) return <div className="ad-transcript">{renderItems(shown)}</div>
  if (ended) return null
  return (
    <div className="ad-note">
      {running ? 'Its steps appear here as it works.' : 'No transcript was found for this agent.'}
    </div>
  )
}

export function WorkflowAgentView({
  task,
  agent
}: {
  task: SessionTask | undefined
  agent: WorkflowAgentProgress
}) {
  const live = isTaskLive(task)
  const now = useNow(live)
  const st = workflowAgentRowStatus(agent, live, task?.status === 'completed')
  const run = useAgentRun(agent)
  const { prompt, shown, result, why } = agentReading(run, agent, st)

  return (
    <>
      <AgentVitals agent={agent} st={st} at={live ? now : task?.endTime} />
      <div className="wfa">
        {prompt && <DelegatedTask prompt={prompt} from="the workflow" />}
        {run && <AgentSteps shown={shown} running={st === 'run'} ended={Boolean(result || why)} />}
        {why && (
          <Returned head="Failed">
            <div className="wfa-why">{why}</div>
          </Returned>
        )}
        {result && (
          <Returned head="Result returned to the workflow">
            <MarkdownText text={result} />
          </Returned>
        )}
      </div>
    </>
  )
}
