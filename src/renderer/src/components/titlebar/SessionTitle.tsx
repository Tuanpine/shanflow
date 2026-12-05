// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import type { MenuPos } from '../sidebar/RailMenu'
import { RenameInput } from '../sidebar/RenameInput'
import { SessionMenu } from '../sidebar/SessionMenu'
import { Kebab } from '../sidebar/row-keys'
import { useRunName } from '../sidebar/ScheduleMarks'
import { trace } from '../lib/trace'

const log = trace('app')

export function SessionTitle({ session }: { session: Session }) {
  const runName = useRunName(session)
  const renameSession = useStore((s) => s.renameSession)
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const [editing, setEditing] = useState(false)
  const more = useRef<HTMLButtonElement>(null)

  const open = (fromKeyboard = false): void => {
    const r = more.current!.getBoundingClientRect()
    setMenu({ x: r.left, y: r.bottom, fromKeyboard })
  }
  const commit = (v: string): void => {
    setEditing(false)
    log('rename-commit', { kind: 'session', sessionId: session.id, from: 'title' })
    renameSession(session.id, v)
  }

  return (
    <>
      {editing ? (
        <RenameInput value={session.title} onCommit={commit} onCancel={() => setEditing(false)} />
      ) : (
        <span
          className="tb-title-text no-drag"
          onContextMenu={(e) => {
            e.preventDefault()
            open()
          }}
        >
          {runName ?? session.title}
        </span>
      )}
      <button
        ref={more}
        className="tb-btn tb-more no-drag"
        aria-label="Session actions"
        data-tip="Session actions"
        aria-haspopup="menu"
        aria-expanded={!!menu}
        onMouseDown={(e) => {
          if (menu) e.stopPropagation()
        }}
        onClick={(e) => (menu ? setMenu(null) : open(e.detail === 0))}
      >
        <Kebab />
      </button>
      <SessionMenu session={session} pos={menu} onClose={() => setMenu(null)} onRename={() => setEditing(true)} />
    </>
  )
}
