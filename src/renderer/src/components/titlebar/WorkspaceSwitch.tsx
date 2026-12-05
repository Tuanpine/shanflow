// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, useRef, useState } from 'react'
import { useStore } from '../../store'
import { shownStatuses } from '../../store/session-status'
import type { Workspace, WorkspaceId } from '@shared/protocol'
import { Plus } from '../icons'
import { needLabel } from '../lib/presence'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { RenameInput } from '../sidebar/RenameInput'
import { trace } from '../lib/trace'
import { chordAria, chordLabel } from '../lib/chords'
import { RemoveWorkspaceSheet, WorkspaceActions } from './WorkspaceActions'
import { WsMark, WsTile, wsColor } from './ws-tile'

const log = trace('app')

interface WsMarks {
  waiting: boolean
  unread: number
}

function useWorkspaceMarks(): Map<string, WsMarks> {
  const sessions = useStore((s) => s.sessions)
  const projects = useStore((s) => s.projects)
  const statuses = useStore(shownStatuses)
  const inbox = useStore((s) => s.inbox)
  return useMemo(() => {
    const projWs = new Map(projects.map((p) => [p.id, p.workspaceId]))
    const acc = new Map<string, WsMarks>()
    for (const sess of sessions) {
      const wsId = projWs.get(sess.projectId)
      if (sess.archived || !wsId) continue
      const cur = acc.get(wsId) ?? { waiting: false, unread: 0 }
      if (needLabel(statuses[sess.id] ?? sess.status)) cur.waiting = true
      cur.unread += inbox[sess.id] ?? 0
      acc.set(wsId, cur)
    }
    return acc
  }, [sessions, projects, statuses, inbox])
}

function Kebab() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="3.4" r="1.3" />
      <circle cx="8" cy="8" r="1.3" />
      <circle cx="8" cy="12.6" r="1.3" />
    </svg>
  )
}

function WorkspaceRow({
  ws,
  current,
  marks,
  editing,
  actionsOn,
  onPick,
  onActions,
  onRenamed
}: {
  ws: Workspace
  current: boolean
  marks: WsMarks | undefined
  editing: boolean
  actionsOn: boolean
  onPick: () => void
  onActions: (pos: MenuPos, beside: boolean) => void
  onRenamed: (name: string | null) => void
}) {
  if (editing)
    return (
      <div className="ws-item editing">
        <WsTile ws={ws} />
        <RenameInput value={ws.name} onCommit={onRenamed} onCancel={() => onRenamed(null)} />
      </div>
    )
  return (
    <div
      role="none"
      className={`ws-item${current ? ' cur' : ''}${actionsOn ? ' ctx-on' : ''}`}
      onContextMenu={(e) => {
        e.preventDefault()
        onActions({ x: e.clientX, y: e.clientY }, false)
      }}
    >
      <button role="menuitemradio" aria-checked={current} className="ws-pick-row" onClick={onPick}>
        <WsTile ws={ws} />
        <span className="wsn">{ws.name}</span>
        {!!marks?.unread && <span className="inbox">{marks.unread}</span>}
        {marks?.waiting && (
          <span className="attn-dot" role="img" aria-label="A session here is waiting on you" data-tip="Waiting on you" />
        )}
      </button>
      <button
        type="button"
        className="ws-more"
        aria-label={`Actions for ${ws.name}`}
        data-tip="Actions"
        onClick={(e) => {
          const row = e.currentTarget.closest('.ws-item')!.getBoundingClientRect()
          const list = e.currentTarget.closest('.ws-menu')!.getBoundingClientRect()
          onActions({ x: list.right + 4, y: row.top - 9 }, true)
        }}
      >
        <Kebab />
      </button>
    </div>
  )
}

export function WorkspaceSwitch() {
  const workspaces = useStore((s) => s.workspaces)
  const activeId = useStore((s) => s.activeWorkspaceId)
  const switchWorkspace = useStore((s) => s.switchWorkspace)
  const createWorkspace = useStore((s) => s.createWorkspace)
  const renameWorkspace = useStore((s) => s.renameWorkspace)
  const marks = useWorkspaceMarks()
  const [listAt, setListAt] = useState<MenuPos | null>(null)
  const [editingId, setEditingId] = useState<WorkspaceId | null>(null)
  const [actions, setActions] = useState<{ id: WorkspaceId; pos: MenuPos; beside: boolean } | null>(null)
  const [removing, setRemoving] = useState<Workspace | null>(null)
  const tileRef = useRef<HTMLButtonElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)

  if (!workspaces.length) return null
  const active = workspaces.find((w) => w.id === activeId) ?? workspaces[0]!
  const waitingIn = workspaces.find((w) => w.id !== active.id && marks.get(w.id)?.waiting)
  const acting = actions && workspaces.find((w) => w.id === actions.id)

  const openList = (): void => {
    const r = tileRef.current!.getBoundingClientRect()
    setListAt({ x: r.left, y: r.bottom + 2 })
  }
  const closeList = (): void => {
    setListAt(null)
    setEditingId(null)
    setActions(null)
  }
  const rename = (id: WorkspaceId): void => {
    if (!listAt) openList()
    setEditingId(id)
  }
  async function newWorkspace(): Promise<void> {
    log('workspace-create')
    await createWorkspace('New workspace')
    setEditingId(useStore.getState().activeWorkspaceId)
  }

  return (
    <>
      <button
        ref={tileRef}
        className="ws-switch"
        style={wsColor(active)}
        aria-haspopup="menu"
        aria-expanded={!!listAt}
        aria-label={`Workspace: ${active.name}.${waitingIn ? ` A session in ${waitingIn.name} is waiting on you.` : ''}`}
        data-tip={`Workspace: ${active.name}`}
        data-key={`${chordLabel('workspace.prev')} ${chordLabel('workspace.next')}`}
        aria-keyshortcuts={`${chordAria('workspace.prev')} ${chordAria('workspace.next')}`}
        onClick={() => (listAt ? closeList() : openList())}
        onContextMenu={(e) => {
          e.preventDefault()
          setActions({ id: active.id, pos: { x: e.clientX, y: e.clientY }, beside: false })
        }}
      >
        <WsMark name={active.name} kind="bar" />
        {waitingIn && <span className="attn-dot" aria-hidden="true" />}
      </button>
      {listAt && (
        <RailMenu pos={listAt} onClose={closeList} className="ctx-menu ws-menu" alsoInside={[tileRef, actionsRef]}>
          <div role="menu" aria-label="Workspaces">
            {workspaces.map((ws) => (
              <WorkspaceRow
                key={ws.id}
                ws={ws}
                current={ws.id === active.id}
                marks={marks.get(ws.id)}
                editing={editingId === ws.id}
                actionsOn={!!actions?.beside && actions.id === ws.id}
                onPick={() => {
                  closeList()
                  log('workspace-switch', { workspaceId: ws.id })
                  switchWorkspace(ws.id)
                }}
                onActions={(pos, beside) => setActions({ id: ws.id, pos, beside })}
                onRenamed={(name) => {
                  setEditingId(null)
                  if (name !== null) void renameWorkspace(ws.id, name)
                }}
              />
            ))}
            <div className="rail-div" />
            <button role="menuitem" className="ws-new" onClick={() => void newWorkspace()}>
              <Plus /> New workspace…
            </button>
          </div>
        </RailMenu>
      )}
      {acting && actions && (
        <WorkspaceActions
          ws={acting}
          pos={actions.pos}
          menuRef={actionsRef}
          onClose={() => setActions(null)}
          onRename={() => rename(acting.id)}
          onRemove={() => {
            closeList()
            setRemoving(acting)
          }}
        />
      )}
      {removing && <RemoveWorkspaceSheet ws={removing} onClose={() => setRemoving(null)} />}
    </>
  )
}
