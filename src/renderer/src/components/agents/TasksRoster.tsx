// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { ReactNode } from 'react'
import type { SessionTask } from '../../store/types'
import { userTurnCount } from '../../tasks/task-fold'
import { deriveRoster, type CarriedRows, type RosterFilter, type RosterRow, type RosterSource, type Species } from '../../tasks/roster-view'
import { GroupChev } from './bgGlyphs'
import { RosterRowView } from './RosterRowView'
import { BgTaskFilter } from './BgTaskFilter'
import { StopAllControl } from './StopAllControl'
import { tokensShort } from '../lib/format'
import { useNow } from '../lib/useNow'
import { Facts } from '../lib/FactDot'
import { stopBackgroundShown } from '../lib/presence'

interface RowActs {
  onOpen: (taskId: string) => void
  currentId?: string | undefined
}

function RosterGroup({
  label,
  rows,
  collapsed,
  onToggle,
  now,
  acts
}: {
  label: string
  rows: RosterRow[]
  collapsed: boolean
  onToggle: () => void
  now: number
  acts: RowActs
}) {
  return (
    <div className={`bt-group${collapsed ? ' collapsed' : ''}`}>
      <div
        className="bt-grp"
        role="button"
        tabIndex={0}
        aria-expanded={!collapsed}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onToggle()
          }
        }}
      >
        <GroupChev />
        {label} <span className="n">{rows.length}</span>
      </div>
      {!collapsed && (
        <div className="bt-grp-rows">
          {rows.map((r) => (
            <RosterRowView key={r.info.taskId} row={r} now={now} onOpen={acts.onOpen} current={r.info.taskId === acts.currentId} />
          ))}
        </div>
      )}
    </div>
  )
}

function BackgroundSpend({ rows }: { rows: RosterRow[] }) {
  const spent = (t: SessionTask | undefined): number => t?.usage?.totalTokens ?? 0
  const tokens = rows.reduce(
    (n, r) => n + spent(r.info.live) + (r.info.owned ?? []).reduce((m, t) => m + spent(t), 0),
    0
  )
  const tokenClause = tokens > 0 ? ` · ${tokensShort(tokens)} tokens` : ''
  return (
    <span className="spend">
      <Facts text={`${rows.length} task${rows.length === 1 ? '' : 's'}${tokenClause}`} />
    </span>
  )
}

export interface RosterData extends RosterSource {
  localRunning: boolean
}

export function TasksRoster({
  data,
  head,
  onOpen,
  onStopAll,
  currentId
}: {
  data: RosterData
  head?: ReactNode
  onOpen: (taskId: string) => void
  onStopAll: () => void
  currentId?: string | undefined
}) {
  const { items, tasks, localRunning } = data
  const [active, setActive] = useState<Set<Species>>(() => new Set())
  const [previousCollapsed, setPreviousCollapsed] = useState(true)
  const [held, setHeld] = useState<readonly string[]>()
  const [carried, setCarried] = useState<CarriedRows>(() => ({ turn: userTurnCount(items), ids: new Set() }))

  const roster = deriveRoster(data, { held, filter: active, carried })
  if (roster.carried !== carried) setCarried(roster.carried)
  const { rows, groups } = roster
  const now = useNow(roster.running > 0)
  const acts: RowActs = { onOpen, currentId }

  const applyFilter = (id: RosterFilter): void => {
    if (id === 'all') return setActive(new Set())
    setActive((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const folded = (base: boolean): boolean => (active.size === 0 ? base : false)

  return (
    <div className="bt-listing">
      {head}

      <BgTaskFilter active={active} onPick={applyFilter} />

      <div
        className="bt-list-body"
        onPointerEnter={() => setHeld(roster.agents.map((a) => a.taskId))}
        onPointerLeave={() => setHeld(undefined)}
      >
        {rows.length === 0 ? (
          <div className="bt-empty">
            No background tasks — delegated runs appear here live while they work.
          </div>
        ) : (
          <>
            {groups.current.length > 0 && (
              <div className="bt-grp-rows bt-current">
                {groups.current.map((r) => (
                  <RosterRowView key={r.info.taskId} row={r} now={now} onOpen={onOpen} current={r.info.taskId === currentId} />
                ))}
              </div>
            )}
            {groups.previous.length > 0 && (
              <RosterGroup
                label="Previous turns"
                rows={groups.previous}
                collapsed={folded(previousCollapsed)}
                onToggle={() => setPreviousCollapsed((v) => !v)}
                now={now}
                acts={acts}
              />
            )}
          </>
        )}
      </div>

      {stopBackgroundShown(tasks, localRunning) ? (
        <StopAllControl tasks={tasks} where="roster" onStopAll={onStopAll}>
          <BackgroundSpend rows={rows} />
        </StopAllControl>
      ) : (
        rows.length > 0 && (
          <div className="bt-stopfoot">
            <BackgroundSpend rows={rows} />
          </div>
        )
      )}
    </div>
  )
}
