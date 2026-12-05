// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { ScheduleView, Session } from '@shared/protocol'
import { useStore } from '../../store'
import { repeatsOf, taskOfRun } from '../../store/schedule-selectors'
import { ScheduleClock } from '../icons'
import { CapCard } from '../composer/CapList'
import { HEALTH_LINE, McpPanel, detailOf, shortName } from '../composer/McpPanel'
import type { McpHealth, SessionMcp } from '../composer/useSessionMcp'
import { nextInLine } from '../sidebar/schedule-words'
import { RepeatSection, TaskSection } from '../titlebar/ScheduleChip'

export interface OpenCtl {
  isOpen(key: string): boolean
  toggle(key: string, anchor: HTMLElement): void
}

const SHOWN = 4

const rank = (h: McpHealth | undefined): number => (h === 'fail' || h === 'auth' ? 0 : h === 'ok' ? 1 : 2)

function Health({ h }: { h: McpHealth }) {
  if (h === 'fail' || h === 'auth')
    return (
      <>
        <span className="bad">{h === 'fail' ? 'failed' : 'needs auth'}</span>
        <span className="dot fail" />
      </>
    )
  return <span className={h === 'ok' ? 'dot ok' : 'dot'} />
}

export function ConnectorsSection({ mcp, ctl }: { mcp: SessionMcp; ctl: OpenCtl }) {
  const [more, setMore] = useState(false)
  const on = mcp.servers.filter((s) => mcp.health(s)).sort((a, b) => rank(mcp.health(a)) - rank(mcp.health(b)))
  const folds = on.length > SHOWN + 1
  return (
    <section className="dtl-sec">
      <div className="dtl-sh">
        Connectors
        <button
          type="button"
          className="act"
          aria-haspopup="dialog"
          aria-expanded={ctl.isOpen('mcp')}
          data-tip="Edit connectors"
          onClick={(e) => ctl.toggle('mcp', e.currentTarget)}
        >
          Edit
        </button>
      </div>
      {(folds && !more ? on.slice(0, SHOWN) : on).map((s) => {
        const h = mcp.health(s)!
        const why = h === 'fail' ? mcp.reason(s) : undefined
        return (
          <button
            key={s.name}
            type="button"
            className="dtl-row dtl-cn"
            aria-haspopup="dialog"
            aria-expanded={ctl.isOpen(`card:${s.name}`)}
            data-tip={why ? `Failed: ${why}` : HEALTH_LINE[h]}
            onClick={(e) => ctl.toggle(`card:${s.name}`, e.currentTarget)}
          >
            <span className="tile">{shortName(s)[0]!.toUpperCase()}</span>
            <span className="t">{shortName(s)}</span>
            <span className="end">
              <Health h={h} />
            </span>
          </button>
        )
      })}
      {on.length === 0 && <div className="dtl-none">None on</div>}
      {folds && (
        <button type="button" className="dtl-more" onClick={() => setMore(!more)}>
          {more ? 'Show less' : `Show ${on.length - SHOWN} more`}
        </button>
      )}
    </section>
  )
}

export function McpPop({ mcp, close }: { mcp: SessionMcp; close: () => void }) {
  const openPlugins = useStore((s) => s.openPlugins)
  return (
    <McpPanel
      mcp={mcp}
      onManage={(focus) => {
        close()
        mcp.openManager(focus)
      }}
      onPlugin={(target) => {
        close()
        openPlugins(target)
      }}
    />
  )
}

export function CardPop({ mcp, name }: { mcp: SessionMcp; name: string }) {
  const openPlugins = useStore((s) => s.openPlugins)
  const s = mcp.servers.find((x) => x.name === name)
  return s ? (
    <div className="add-panel">
      <CapCard detail={detailOf(s, mcp, openPlugins)} top={0} />
    </div>
  ) : null
}

interface SchedRow {
  view: ScheduleView
  task: boolean
}

function scheduleRows(schedules: ScheduleView[], session: Session): SchedRow[] {
  const task = taskOfRun(schedules, session)
  return [...repeatsOf(schedules, session.id).map((view) => ({ view, task: false })), ...(task ? [{ view: task, task: true }] : [])]
}

export function SchedulesSection({ session, ctl }: { session: Session; ctl: OpenCtl }) {
  const schedules = useStore((s) => s.schedules)
  const rows = scheduleRows(schedules, session)
  if (rows.length === 0) return null
  return (
    <section className="dtl-sec">
      <div className="dtl-sh">Schedules</div>
      {rows.map(({ view, task }) => (
        <button
          key={view.id}
          type="button"
          className="dtl-row"
          aria-haspopup="dialog"
          aria-expanded={ctl.isOpen(`sch:${view.id}`)}
          onClick={(e) => ctl.toggle(`sch:${view.id}`, e.currentTarget)}
        >
          <ScheduleClock className="g" />
          <span className="t">{task ? view.name : view.frequency.summary}</span>
          <span className="end">
            {!view.enabled ? <span className="q">Paused</span> : view.nextFireAt !== null && `next ${nextInLine(view.nextFireAt)}`}
          </span>
        </button>
      ))}
    </section>
  )
}

export function SchedulePop({ session, id, close }: { session: Session; id: string; close: () => void }) {
  const schedules = useStore((s) => s.schedules)
  const row = scheduleRows(schedules, session).find((r) => r.view.id === id)
  if (!row) return null
  return (
    <div className="sched-pop" role="dialog" aria-label="Schedule">
      {row.task ? <TaskSection task={row.view} close={close} /> : <RepeatSection repeat={row.view} close={close} />}
    </div>
  )
}
