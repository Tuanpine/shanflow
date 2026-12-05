// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, useRef } from 'react'
import { useStore, inListedWorktree } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { isolatedIn, type AgentEngine, type Session } from '@shared/protocol'
import { IsoMark } from '../icons'
import { EngineMark } from '../engines/EngineMark'
import { effectiveStatus, rosterGlyph, sessionAsk, statusVerb } from '../lib/presence'
import { StatusGlyph } from '../lib/StatusGlyph'
import type { MenuPos } from './RailMenu'
import { RenameInput } from './RenameInput'
import { SessionMenu } from './SessionMenu'
import { MAIN_CHECKOUT, startSessionDrag } from './reorder'
import { FamilyMarks, nestClass, rowTitle, type RowNest } from './FamilyMarks'
import { RepeatMark, useRunName } from './ScheduleMarks'
import { RowMore, rowKeys } from './row-keys'
import { trace } from '../lib/trace'

const log = trace('sidebar')

export interface Reorder {
  manual: boolean
  dropClass: '' | ' dragging' | ' drop-before' | ' drop-after'
  onDragStart: () => void
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onDragEnd: () => void
}

export interface RowDnd {
  manual: boolean
  start: (s: Session) => void
  over: (e: React.DragEvent, s: Session) => void
  drop: (e: React.DragEvent, s: Session) => void
  end: () => void
}

export function SessionRow({
  session,
  active,
  reorder,
  engine,
  nest,
  level
}: {
  session: Session
  active: boolean
  reorder: Reorder
  level: number
  engine?: AgentEngine | undefined
  nest?: RowNest | undefined
}) {
  const status = useStore((s) => effectiveStatus(sessionStatus(s, session.id) ?? session.status, s.tasks[session.id]))
  const unseen = useStore((s) => s.unseen[session.id] ?? false)
  const offline = useStore((s) => s.offline[session.id] ?? false)
  const ask = useStore((s) => sessionAsk(status, s.threads[session.id]))
  const verb = statusVerb(status, unseen, offline, ask)
  const inbox = useStore((s) => s.inbox[session.id] ?? 0)
  const listed = useStore((s) => inListedWorktree(s, session))
  const iso = listed ? undefined : isolatedIn(session)
  const openSession = useStore((s) => s.openSession)
  const renameSession = useStore((s) => s.renameSession)
  const runName = useRunName(session)
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const grabbedGrip = useRef(false)

  return (
    <div
      className={`s-item${active ? ' active' : ''}${session.archived ? ' archived' : ''}${nestClass(nest)}${reorder.dropClass}`}
      data-tip={rowTitle(nest, session.title, status, verb)}
      role="treeitem"
      data-session={session.id}
      aria-labelledby={`srow-${session.id}`}
      aria-level={level}
      aria-selected={active}
      aria-expanded={nest?.role === 'parent' ? !nest.folded : undefined}
      tabIndex={-1}
      onKeyDown={rowKeys({ rename: () => setEditing(true), menu: setMenu })}
      onClick={() => {
        if (editing) return
        log('session-select', { sessionId: session.id })
        openSession(session.id)
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!editing) setMenu({ x: e.clientX, y: e.clientY })
      }}
      draggable={!editing && nest?.role !== 'child'}
      onMouseDown={(e) => {
        grabbedGrip.current = !!(e.target as HTMLElement).closest('.s-title')
      }}
      onDragStart={(e) => {
        if (reorder.manual && !grabbedGrip.current) {
          e.preventDefault()
          return
        }
        startSessionDrag(e, session, listed ? session.worktree!.path : MAIN_CHECKOUT)
        reorder.onDragStart()
      }}
      onDragOver={reorder.onDragOver}
      onDrop={reorder.onDrop}
      onDragEnd={() => {
        grabbedGrip.current = false
        reorder.onDragEnd()
      }}
    >
      {editing ? (
        <RenameInput
          value={session.title}
          onCommit={(v) => { setEditing(false); log('rename-commit', { kind: 'session', sessionId: session.id }); renameSession(session.id, v) }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <span
            id={`srow-${session.id}`}
            className="s-title"
            data-tip={runName ? `${session.title} · ${runName}` : session.title}
            onDoubleClick={(e) => { e.stopPropagation(); setEditing(true) }}
          >
            {runName ? `${session.title} · ${runName}` : session.title}
          </span>
          <FamilyMarks sessionId={session.id} nest={nest} />
          {inbox > 0 && <span className="inbox">{inbox}</span>}
          {iso && (
            <span
              className="iso"
              data-tip={iso.branch ? `Isolated on ${iso.branch}` : 'Isolated worktree'}
            >
              <IsoMark />
            </span>
          )}
          <RepeatMark sessionId={session.id} />
          {}
          {engine && <EngineMark engine={engine} className="s-eng" />}
          <RowMore onOpen={setMenu} />
        </>
      )}
      <StatusGlyph glyph={rosterGlyph(status, unseen, offline)} />
      <SessionMenu
        session={session}
        pos={menu}
        onClose={() => setMenu(null)}
        onRename={() => setEditing(true)}
      />
    </div>
  )
}
