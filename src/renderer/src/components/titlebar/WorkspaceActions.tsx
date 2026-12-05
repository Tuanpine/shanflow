// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useShallow } from 'zustand/react/shallow'
import { DEFAULT_WORKSPACE_ID, type Workspace, type WorkspaceColor } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { Edit, Trash } from '../icons'
import { atRest } from '../lib/burn'
import { effectiveStatus } from '../lib/presence'
import { ConfirmSheet, factsLine } from '../sidebar/FamilySheets'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { trace } from '../lib/trace'
import { removeBody, scheduledTasksIn } from './remove-workspace-copy'
import { WsTile, wsVars } from './ws-tile'

const log = trace('app')

const titled = (c: string): string => c[0]!.toUpperCase() + c.slice(1)

const BY_HUE: readonly WorkspaceColor[] = ['slate', 'blue', 'teal', 'moss', 'yellow', 'cocoa', 'indigo', 'plum', 'rose', 'red']

export function WorkspaceActions({
  ws,
  pos,
  menuRef,
  onClose,
  onRename,
  onRemove
}: {
  ws: Workspace
  pos: MenuPos
  menuRef: React.RefObject<HTMLDivElement | null>
  onClose: () => void
  onRename: () => void
  onRemove: () => void
}) {
  const setWorkspaceColor = useStore((s) => s.setWorkspaceColor)
  return (
    <RailMenu pos={pos} onClose={onClose} className="ws-actions" menuRef={menuRef}>
      <button
        role="menuitem"
        onClick={() => {
          onClose()
          onRename()
        }}
      >
        <Edit /> Rename
      </button>
      <div className="ws-swatches" role="radiogroup" aria-label="Colour">
        {BY_HUE.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={(ws.color ?? 'slate') === c}
            aria-label={titled(c)}
            data-tip={titled(c)}
            style={wsVars(c)}
            onClick={() => {
              log('workspace-color', { workspaceId: ws.id, color: c })
              setWorkspaceColor(ws.id, c)
            }}
          />
        ))}
      </div>
      {ws.id !== DEFAULT_WORKSPACE_ID && (
        <>
          <div className="rail-div" />
          <button
            role="menuitem"
            className="danger"
            onClick={() => {
              onClose()
              onRemove()
            }}
          >
            <Trash /> Remove
          </button>
        </>
      )}
    </RailMenu>
  )
}


export function RemoveWorkspaceSheet({ ws, onClose }: { ws: Workspace; onClose: () => void }) {
  const removeWorkspace = useStore((s) => s.removeWorkspace)
  const { projects, running, tasks } = useStore(
    useShallow((s) => {
      const ids = new Set<string>(s.projects.filter((p) => p.workspaceId === ws.id).map((p) => p.id))
      const live = s.sessions.filter(
        (x) => ids.has(x.projectId) && !atRest(effectiveStatus(sessionStatus(s, x.id) ?? x.status, s.tasks[x.id]))
      )
      return { projects: ids.size, running: live.length, tasks: scheduledTasksIn(s.schedules, ids) }
    })
  )
  return (
    <ConfirmSheet
      label="Remove workspace"
      mark={<WsTile ws={ws} />}
      head={`Remove “${ws.name}”?`}
      body={factsLine(removeBody(projects, running, tasks))}
      danger={{
        label: 'Remove',
        run: () => {
          log('workspace-remove', { workspaceId: ws.id, projects, running })
          void removeWorkspace(ws.id)
        }
      }}
      onClose={onClose}
    />
  )
}
