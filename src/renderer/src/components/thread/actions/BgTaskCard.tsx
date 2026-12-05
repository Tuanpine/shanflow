// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionStatus } from '@shared/protocol'
import type { TaskKind } from '../../../tasks/task-kind'
import { taskEndState, type TaskEndState } from '../../../tasks/task-status'
import type { ActionItem } from '../units'
import type { SessionTask } from '../../../store'
import { fmtDuration } from '../../lib/format'
import { Eye, OkTick, ToolMark, XMark } from '../../icons'
import { FactDot, Facts } from '../../lib/FactDot'

export function BgTaskCard({
  item,
  kind,
  progress,
  task,
  onOpen
}: {
  item: ActionItem
  kind: TaskKind
  progress?: string | undefined
  task?: SessionTask | undefined
  onOpen: () => void
}) {
  const { card } = item
  const monitor = kind === 'monitor'
  const name = card.subtitle || 'Sub-agent'
  const state = cardState(card.status, task)
  const running = state === 'running'
  const species = speciesLabel(kind, task)
  return (
    <button type="button" className={`bgtask ${state}`} onClick={onOpen}>
      <span className="badge">{monitor ? <Eye /> : <ToolMark kind="task" />}</span>
      <span className="what">
        <span className="hdr">
          <b>{name}</b>
          <FactDot />
          <span className="eyb">{species}</span>
        </span>
        <span className="st">
          <span className={running ? 'verb crest' : 'verb'}>
            <Facts text={verbLine(state, monitor, progress, task)} />
          </span>
        </span>
      </span>
      {!running && (
        <span className="go">
          {state === 'done' && <OkTick />}
          {state === 'fail' && <XMark />}
          <span className="state">{STATE_WORD[state]}</span>
        </span>
      )}
    </button>
  )
}

function speciesLabel(kind: TaskKind, task: SessionTask | undefined): string {
  switch (kind) {
    case 'monitor':
      return 'monitor'
    case 'command':
      return 'background command'
    case 'remote':
      return 'remote agent'
    case 'workflow':
      return 'workflow'
    default:
      return task?.isBackgrounded ? 'background task' : 'sub-agent'
  }
}

type CardState = 'running' | 'done' | 'fail' | 'stopped'

const STATE_WORD: Record<CardState, string> = { running: '', done: 'done', fail: 'error', stopped: 'stopped' }

const END_STATE: Record<TaskEndState, CardState> = { live: 'running', done: 'done', failed: 'fail', stopped: 'stopped' }

function cardState(status: ActionStatus, task: SessionTask | undefined): CardState {
  if (task) return END_STATE[taskEndState(task)]
  return status === 'running' ? 'running' : status === 'error' ? 'fail' : 'done'
}

function verbLine(
  state: CardState,
  monitor: boolean,
  progress: string | undefined,
  task: SessionTask | undefined
): string {
  if (state === 'running') return progress ?? idleLine(monitor, task)
  if (state === 'fail') return task?.summary || task?.error || 'Couldn’t finish — nothing returned'
  if (state === 'stopped') return 'Stopped'
  const dur = taskDuration(task)
  if (task?.summary) return dur ? `${task.summary} · ${dur}` : task.summary
  return monitor ? 'Watch ended' : 'Done — result returned to the main agent'
}

function idleLine(monitor: boolean, task: SessionTask | undefined): string {
  if (monitor) return 'Watching…'
  return task?.isBackgrounded ? '' : 'Working…'
}

function taskDuration(task: SessionTask | undefined): string | null {
  const wall =
    task?.endTime !== undefined && task.startedAt !== undefined
      ? task.endTime - task.startedAt - (task.totalPausedMs ?? 0)
      : undefined
  const ms = task?.usage?.durationMs ?? wall
  if (!ms || ms < 1000) return null
  return fmtDuration(Math.round(ms / 1000))
}
