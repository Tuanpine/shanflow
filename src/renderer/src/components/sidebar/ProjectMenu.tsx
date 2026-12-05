// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { Project, WorkspaceId } from '@shared/protocol'
import { Gear } from '../icons'
import { copyText } from '../lib/clipboard'
import { WsTile } from '../titlebar/ws-tile'
import { RailMenu, RailSubMenu, type MenuPos } from './RailMenu'
import { ChainIcon } from './ProjectLinks'
import {
  CopyGlyph, FolderGlyph, MoveToWorkspaceGlyph, PlusGlyph, RemoveProjectGlyph, RenameGlyph, TerminalGlyph
} from './menu-glyphs'
import { NewHereItems } from './NewHereItems'
import { trace } from '../lib/trace'

const log = trace('sidebar')

function MoveToWorkspace({ project, onClose }: { project: Project; onClose: () => void }) {
  const workspaces = useStore((s) => s.workspaces)
  const moveProjectToWorkspace = useStore((s) => s.moveProjectToWorkspace)
  const createWorkspace = useStore((s) => s.createWorkspace)

  const to = (id: WorkspaceId): void => {
    onClose()
    if (id === project.workspaceId) return
    log('rail-menu', { action: 'moveToWorkspace', projectId: project.id, workspaceId: id })
    void moveProjectToWorkspace(project.id, id)
  }
  async function toNew(): Promise<void> {
    onClose()
    log('rail-menu', { action: 'moveToNewWorkspace', projectId: project.id })
    await createWorkspace('New workspace')
    await moveProjectToWorkspace(project.id, useStore.getState().activeWorkspaceId)
  }
  if (workspaces.length < 2)
    return (
      <button onClick={() => void toNew()}>
        <MoveToWorkspaceGlyph />
        Move to new workspace…
      </button>
    )

  return (
    <RailSubMenu className="ws-move" icon={<MoveToWorkspaceGlyph />} label="Move to workspace">
      {workspaces.map((w) => {
        const here = w.id === project.workspaceId
        return (
          <button key={w.id} role="menuitemradio" aria-checked={here} className={here ? 'ws-pick cur' : 'ws-pick'} onClick={() => to(w.id)}>
            <WsTile ws={w} />
            {w.name}
          </button>
        )
      })}
      <div className="rail-div" />
      <button className="mk-new" onClick={() => void toNew()}>
        <PlusGlyph />
        New workspace…
      </button>
    </RailSubMenu>
  )
}

export function FolderItems({ path, onClose }: { path: string; onClose: () => void }) {
  const act = (action: string, run: () => void) => (): void => {
    onClose()
    log('rail-menu', { action })
    run()
  }
  return (
    <>
      <button onClick={act('showInFinder', () => void window.api.showInFinder(path))}>
        <FolderGlyph />
        {window.api.platform === 'win32' ? 'Show in Explorer' : 'Show in Finder'}
      </button>
      {}
      <button onClick={act('showInTerminal', () => void window.api.showInTerminal(path))}>
        <TerminalGlyph />
        Open in Terminal
      </button>
      <button onClick={act('copyPath', () => void copyText(path))}>
        <CopyGlyph />
        Copy path
      </button>
    </>
  )
}

export function ProjectMenu({ project, pos, onClose, onRename, onNewGroup, onLink, onRemove }: {
  project: Project
  pos: MenuPos
  onClose: () => void
  onRename: () => void
  onNewGroup: () => void
  onLink: () => void
  onRemove: () => void
}) {
  const selectProject = useStore((s) => s.selectProject)
  const openSettings = useStore((s) => s.openSettings)
  const linkable = useStore((s) => s.projects.some((p) => p.id !== project.id && p.workspaceId === project.workspaceId))
  const act = (action: string, run: () => void) => (): void => {
    onClose()
    log('rail-menu', { action, projectId: project.id })
    run()
  }

  return (
    <RailMenu pos={pos} onClose={onClose} className="ctx-menu">
      <NewHereItems project={project} onClose={onClose} onNewGroup={onNewGroup} />
      <div className="rail-div" />
      <button onClick={act('rename', onRename)}>
        <RenameGlyph />
        Rename
      </button>
      <button onClick={act('projectSettings', () => { selectProject(project.id); openSettings('project') })}>
        <Gear sw={2} />
        Project settings…
      </button>
      <div className="rail-div" />
      <FolderItems path={project.path} onClose={onClose} />
      <div className="rail-div" />
      <MoveToWorkspace project={project} onClose={onClose} />
      <button
        disabled={!linkable}
        data-tip={linkable ? undefined : 'No other project'}
        onClick={act('linkProjects', onLink)}
      >
        <ChainIcon />
        Link projects…
      </button>
      <button data-tip="Folder stays on disk" onClick={act('removeProject', onRemove)}>
        <RemoveProjectGlyph />
        Remove from ShanFlow
      </button>
    </RailMenu>
  )
}
