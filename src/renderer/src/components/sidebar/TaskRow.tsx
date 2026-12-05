// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { AgentEngine, ScheduleView, Session } from '@shared/protocol'
import { enginesMixed, sessionEngine } from '@shared/codex'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { liveRunSession, taskHasProblem } from '../../store/schedule-selectors'
import { ArrowRight, Clock, Edit, Pause, Play, ScheduleClock, Trash } from '../icons'
import { EngineMark } from '../engines/EngineMark'
import { effectiveStatus, rosterGlyph, sessionAsk, statusVerb, type RosterGlyph } from '../lib/presence'
import { StatusGlyph } from '../lib/StatusGlyph'
import { DeleteSheet } from '../schedules/DeleteSheet'
import { draftOf } from '../schedules/schedule-actions'
import { RailMenu, type MenuPos } from './RailMenu'
import { inLine } from '../schedules/when-words'
import type { TaskRun } from './task-runs'
import { RowMore, rowKeys } from './row-keys'
import { trace } from '../lib/trace'

const log = trace('sidebar')

function taskGlyph(task: ScheduleView, glyph: RosterGlyph): RosterGlyph {
  return (glyph === 'idle' || glyph === 'done') && taskHasProblem(task) ? 'error' : glyph
}

const problemWord = (task: ScheduleView): string =>
  task.runs.find((r) => r.outcome !== 'running')?.outcome === 'failed' ? 'Last run failed' : 'Last run didn’t start'

function TaskMenu({ task, session, pos, onClose, onDelete }: { task: ScheduleView; session: Session; pos: MenuPos; onClose: () => void; onDelete: () => void }) {
  const s = useStore.getState()
  const act = (action: string, run: () => void) => () => {
    onClose()
    log('task-menu', { action, taskId: task.id })
    run()
  }
  return (
    <RailMenu pos={pos} onClose={onClose}>
      <button onClick={act('openInScheduled', () => s.openSchedules(task.id))}>
        <Clock /> Open in Scheduled
      </button>
      {}
      {task.running ? (
        <button onClick={act('openRun', () => void s.openSession(liveRunSession(task) ?? session.id))}>
          <ArrowRight /> Open run
        </button>
      ) : (
        <button onClick={act('runNow', () => void s.runScheduleNow(task.id))}>
          <Play /> Run now
        </button>
      )}
      <button onClick={act(task.enabled ? 'pause' : 'resume', () => void s.setScheduleEnabled(task.id, !task.enabled))}>
        {task.enabled ? <Pause /> : <Play />} {task.enabled ? 'Pause' : 'Resume'}
      </button>
      <button onClick={act('edit', () => s.openScheduleForm(draftOf(task), task.id))}>
        <Edit /> Edit…
      </button>
      <div className="rail-div" />
      <button className="danger" onClick={act('delete', onDelete)}>
        <Trash /> Delete…
      </button>
    </RailMenu>
  )
}

export function TaskRows({ runs, projectId, q }: { runs: readonly TaskRun[]; projectId: string; q: string }) {
  const activeId = useStore((s) => s.activeId)
  const mixed = useStore((s) => enginesMixed(s.engineAuth))
  return runs
    .filter((r) => r.session.projectId === projectId && r.task.name.toLowerCase().includes(q))
    .map(({ task, session }) => (
      <TaskRow
        key={task.id}
        task={task}
        session={session}
        active={activeId === session.id}
        engine={mixed ? sessionEngine(session) : undefined}
      />
    ))
}

export function TaskRow({ task, session, active, engine }: { task: ScheduleView; session: Session; active: boolean; engine?: AgentEngine | undefined }) {
  const status = useStore((s) => effectiveStatus(sessionStatus(s, session.id) ?? session.status, s.tasks[session.id]))
  const unseen = useStore((s) => s.unseen[session.id] ?? false)
  const offline = useStore((s) => s.offline[session.id] ?? false)
  const ask = useStore((s) => sessionAsk(status, s.threads[session.id]))
  const openSession = useStore((s) => s.openSession)
  const deleteSchedule = useStore((s) => s.deleteSchedule)
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const [asking, setAsking] = useState(false)
  const own = rosterGlyph(status, unseen, offline)
  const glyph = taskGlyph(task, own)
  const verb = glyph === own ? statusVerb(status, unseen, offline, ask) : problemWord(task)

  return (
    <div
      className={`s-item task${active ? ' active' : ''}`}
      data-tip={`${task.name} — ${inLine(task.frequency.summary)}${verb ? ` · ${verb}` : ''}`}
      role="treeitem"
      aria-labelledby={`trow-${task.id}`}
      aria-level={2}
      aria-selected={active}
      tabIndex={-1}
      onKeyDown={rowKeys({ menu: setMenu })}
      onClick={() => {
        log('task-row-open', { taskId: task.id, sessionId: session.id })
        void openSession(session.id)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <ScheduleClock className="task-ck" />
      <span id={`trow-${task.id}`} className="s-title">{task.name}</span>
      {engine && <EngineMark engine={engine} className="s-eng" />}
      <StatusGlyph glyph={glyph} />
      <RowMore onOpen={setMenu} />
      {menu && <TaskMenu task={task} session={session} pos={menu} onClose={() => setMenu(null)} onDelete={() => setAsking(true)} />}
      {asking &&
        createPortal(
          <div onClick={(e) => e.stopPropagation()}>
            <DeleteSheet
              name={task.name}
              onDelete={() => {
                setAsking(false)
                log('task-delete', { taskId: task.id })
                void deleteSchedule(task.id)
              }}
              onCancel={() => setAsking(false)}
            />
          </div>,
          document.body
        )}
    </div>
  )
}
