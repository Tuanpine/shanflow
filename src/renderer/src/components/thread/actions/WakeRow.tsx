// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionTask, WakeTask } from '@shared/protocol'
import { useStore } from '../../../store'
import { findTask } from '../../../tasks/task-fold'
import { useThreadSession } from '../thread-scope'
import { ToolMark } from '../../icons'
import { activateProps } from '../../lib/activate'
import { fmtDuration } from '../../lib/format'
import { OkTick, XMark } from '../../icons'
import { wakeRowLabel } from '../fold-summaries'
import type { WakeItem } from '../units'

function EndMark({ status }: { status: WakeTask['status'] }) {
  if (status === 'failed')
    return (
      <span className="act-fail" role="img" aria-label="failed">
        <XMark />
      </span>
    )
  if (status === 'stopped')
    return (
      <svg className="wk-halt" viewBox="0 0 12 12" role="img" aria-label="stopped">
        <rect x="2.5" y="2.5" width="7" height="7" rx="1.2" />
      </svg>
    )
  return <OkTick />
}

const OPENS = { command: 'Open task', agent: 'Open agent', workflow: 'Open workflow' }

function canOpen(task: WakeTask, tasks: Record<string, SessionTask> | undefined): boolean {
  if (task.kind !== 'command') return true
  return task.toolUseId !== undefined && findTask(tasks, task.toolUseId) !== undefined
}

export function WakeRow({ task }: { task: WakeTask }) {
  const sessionId = useThreadSession()
  const openable = useStore((s) => canOpen(task, s.tasks[sessionId]))
  const open = (): void => {
    const s = useStore.getState()
    if (task.toolUseId) s.openAgent(task.toolUseId)
    else s.focusBackgroundTasks()
  }
  const opens = openable ? { className: 'act-h expandable', ...activateProps(open, 'button'), 'data-tip': OPENS[task.kind] } : { className: 'act-h' }
  return (
    <div className="act wake">
      <div {...opens}>
        <ToolMark kind={task.kind === 'command' ? 'bash' : 'task'} tool={task.kind === 'workflow' ? 'Workflow' : undefined} />
        <span className="act-verb">{wakeRowLabel(task)}</span>
        {task.kind !== 'workflow' && <span className="act-target obj">{task.title}</span>}
        <span className="act-status">
          {task.durationMs !== undefined && (
            <span className="act-stat">{fmtDuration(Math.round(task.durationMs / 1000))}</span>
          )}
          <EndMark status={task.status} />
        </span>
        {openable && (
          <svg className="wk-go" viewBox="0 0 12 12" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M2 3v6M2 6h7M6.5 3.5L9 6 6.5 8.5" />
          </svg>
        )}
      </div>
    </div>
  )
}

export function WakeRows({ item }: { item: WakeItem }) {
  return (
    <>
      {item.tasks.map((t) => (
        <WakeRow key={t.taskId} task={t} />
      ))}
    </>
  )
}
