// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, type ReactNode } from 'react'
import type { AgentEngine, PermissionMode, ScheduleFacts, ScheduleProposal, SupportedModel } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { presetOf } from '@shared/schedule-time'
import { useStore } from '../../../store'
import { ENGINE_MARK } from '../../icons'
import { modelShortLabel } from '../../lib/model-label'
import { FactDot, Facts } from '../../lib/FactDot'
import { modesFor } from '../../composer/mode-options'
import { clockRun } from '../schedule-words'
import { dateWords, weekdayClock } from '../../schedules/when-words'
import { useThreadEngine } from '../thread-engine'
import { Pick, modeWord } from './CardControls'

const PICKABLE: readonly PermissionMode[] = ['default', 'acceptEdits', 'plan']
const rank = (m: PermissionMode): number => (PICKABLE.includes(m) ? PICKABLE.indexOf(m) : PICKABLE.length)
const CREATE_BYPASS_TIP = 'Agent-made tasks can’t run in Bypass'
const CHANGE_BYPASS_TIP = 'A change drops Bypass'

interface Words {
  when: string
  project: string
  model: string
  mode: string
}

function wordsOf(f: ScheduleFacts, models: SupportedModel[]): Words {
  return {
    when: f.frequency.summary,
    project: f.projectName,
    model: f.model ? modelShortLabel(f.model, models) : ENGINE_NAME[f.engine],
    mode: modeWord(f.engine, f.permissionMode)
  }
}

function withDots(parts: ReactNode[]): ReactNode[] {
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <span className="dt">
          <FactDot />
        </span>
      )}
      {p}
    </Fragment>
  ))
}

function Changed({ was, now, children }: { was: string | undefined; now: string; children?: ReactNode }) {
  return (
    <>
      {was !== undefined && was !== now && <span className="was">{was}</span>}
      {children ?? <span>{now}</span>}
    </>
  )
}

function ModelFact({ engine, label }: { engine: AgentEngine; label: string }) {
  const Mark = ENGINE_MARK[engine]
  return (
    <span className="ic">
      <Mark className="em" />
      {label}
    </span>
  )
}

export const modePicked = (p: ScheduleProposal): boolean =>
  (p.action === 'create' || p.action === 'update') && p.draft.target.kind === 'new-session'

function ModePick({
  engine,
  value,
  onPick
}: {
  engine: AgentEngine
  value: PermissionMode
  onPick: (m: PermissionMode) => void
}) {
  const options = modesFor(engine)
    .filter((m) => m.value !== 'bypass' && (PICKABLE.includes(m.value) || m.value === value))
    .sort((a, b) => rank(a.value) - rank(b.value))
  return (
    <Pick
      label="Mode"
      value={value}
      options={options.map((m) => ({ value: m.value, label: m.short }))}
      title="Mode"
      onPick={(v) => onPick(v as PermissionMode)}
    />
  )
}

const noBypass = (show: boolean | undefined, agent: string, tip: string): ReactNode =>
  show && (
    <span className="why" data-tip={tip}>
      {`${agent} can’t set Bypass`}
    </span>
  )

function repeatEnd(f: ScheduleFacts): ReactNode[] {
  const end = f.endsAt
  if (end === undefined) return []
  const runs = f.frequency.next.filter((t) => t <= end)
  const [only] = runs
  const once = runs.length === 1 && only !== undefined && f.when.kind !== 'once'
  return [<span>{once ? `runs once: ${weekdayClock(only)}` : `ends ${dateWords(end)}`}</span>]
}

interface FactsProps {
  proposal: ScheduleProposal
  mode: PermissionMode
  onMode: (m: PermissionMode) => void
}

function factParts({ proposal, mode, onMode }: FactsProps, models: SupportedModel[], agent: string): ReactNode[] {
  const { after, before } = proposal
  const a = wordsOf(after, models)
  switch (proposal.action) {
    case 'create':
      return [
        <b>{a.when}</b>,
        <span>{a.project}</span>,
        <ModelFact engine={after.engine} label={a.model} />,
        <>
          <ModePick engine={after.engine} value={mode} onPick={onMode} />
          {noBypass(proposal.bypassDropped, agent, CREATE_BYPASS_TIP)}
        </>
      ]
    case 'update': {
      const b = before ? wordsOf(before, models) : undefined
      const picked = modePicked(proposal)
      return [
        <Changed was={b?.when} now={a.when}>
          <b>{a.when}</b>
        </Changed>,
        <Changed was={b?.project} now={a.project} />,
        <Changed was={b?.model} now={a.model}>
          <ModelFact engine={after.engine} label={a.model} />
        </Changed>,
        <>
          <Changed was={b?.mode} now={picked ? modeWord(after.engine, mode) : a.mode}>
            {picked ? <ModePick engine={after.engine} value={mode} onPick={onMode} /> : undefined}
          </Changed>
          {noBypass(proposal.bypassDropped, agent, CHANGE_BYPASS_TIP)}
        </>
      ]
    }
    case 'delete':
      return [
        <b>{a.when}</b>,
        <span>{a.project}</span>,
        <span>{a.mode}</span>,
        ...(proposal.paused ? [<span>paused</span>] : [])
      ]
    case 'repeat':
      return [<b>{a.when}</b>, ...repeatEnd(after), <span>{a.mode}</span>]
  }
}

export function ScheduleCardFacts(props: FactsProps) {
  const models = useStore((s) => s.supportedModels)
  const agent = ENGINE_NAME[useThreadEngine()]
  return (
    <div className="dc-facts" aria-label="What will run">
      {withDots(factParts(props, models, agent))}
    </div>
  )
}

export function NextTimes({ proposal }: { proposal: ScheduleProposal }) {
  const { after, before } = proposal
  const changed = proposal.action === 'update' && before && before.frequency.summary !== after.frequency.summary
  const custom = after.when.kind === 'cron' && !presetOf(after.when.expr)
  if (!changed || !custom || !after.frequency.next.length) return null
  return (
    <div className="dc-facts next">
      <span>
        Next <Facts text={clockRun(after.frequency.next)} />
      </span>
    </div>
  )
}
