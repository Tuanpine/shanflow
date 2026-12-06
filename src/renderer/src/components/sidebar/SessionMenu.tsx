// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { useStore, groupsForProject, freeBandName, inListedWorktree } from '../../store'
import type { Session } from '@shared/protocol'
import { isClaudeSession } from '@shared/engines'
import { childrenOf, parentOf } from '../../store/nesting'
import { IsoMark, NestUp } from '../icons'
import { RailMenu, RailSubMenu, type MenuPos } from './RailMenu'
import {
  ArchiveGlyph, CompactGlyph, DeleteGlyph, PlusGlyph, RenameGlyph, ScheduleGlyph, TagGlyph, Tick, UngroupedGlyph
} from './menu-glyphs'
import { RowSheet, type RowSheetKind } from './FamilySheets'
import { MOVE_HELD, moveHeldBy, moveHeldTip } from '../../store/worktree-move'
import { trace } from '../lib/trace'

const log = trace('sidebar')

const onOff = (v: boolean): string => (v ? 'On' : 'Off')

function IdleCompactSetting({ session, onClose }: { session: Session; onClose: () => void }) {
  const setSessionOption = useStore((s) => s.setSessionOption)
  const fromProject = useStore((s) => s.projects.find((p) => p.id === session.projectId)?.settings?.autoCompactIdle)
  const fromApp = useStore((s) => s.autoCompactIdle)
  if (!isClaudeSession(session)) return null
  const own = session.options?.autoCompactIdle
  const def = fromProject ?? fromApp
  const source = fromProject != null ? 'the project' : 'app settings'

  const pick = (v: boolean | null): void => {
    onClose()
    log('rail-menu', { action: 'autoCompactIdle', sessionId: session.id, value: v })
    setSessionOption(session.id, { autoCompactIdle: v })
  }
  const line = (label: string, v: boolean | null, extra?: React.ReactNode) => {
    const on = v === null ? own == null : own === v
    return (
      <button
        role="menuitemradio"
        aria-checked={on}
        className={on ? 'cur' : undefined}
        data-tip={v === null ? `From ${source}` : undefined}
        onClick={() => pick(v)}
      >
        {label}
        {extra}
        <Tick on={on} held />
      </button>
    )
  }

  return (
    <>
      <div className="rail-div" />
      <RailSubMenu
        className="rm-set"
        icon={<CompactGlyph />}
        label="Auto-compact when idle"
        value={
          <span className={own != null ? 'rm-val set' : 'rm-val'} data-tip={own != null ? 'Set on this session' : `Default, from ${source}`}>
            {onOff(own ?? def)}
          </span>
        }
      >
        {line('Default', null, <span className="rm-meta">{onOff(def)}</span>)}
        <div className="rail-div" />
        {line('On', true)}
        {line('Off', false)}
      </RailSubMenu>
    </>
  )
}

function GroupBand({ session, onClose }: { session: Session; onClose: () => void }) {
  const groups = useStore((s) => s.groups)
  const assignSessionToGroup = useStore((s) => s.assignSessionToGroup)
  const createGroup = useStore((s) => s.createGroup)
  const projectGroups = groupsForProject(groups, session.projectId)

  async function moveToNewGroup() {
    const name = freeBandName(useStore.getState(), session.projectId, (n) => (n === 1 ? 'New group' : `New group ${n}`))
    const reason = await createGroup(session.projectId, name)
    if (reason) return
    const created = useStore
      .getState()
      .groups.find((g) => g.projectId === session.projectId && g.name === name)
    if (!created) return
    void assignSessionToGroup(session.id, created.id)
    useStore.getState().setNamingGroup(created.id)
  }

  return (
    <>
      <div className="rail-div" />
      <RailSubMenu icon={<TagGlyph />} label="Move to group">
        {projectGroups.map((g) => (
          <button
            key={g.id}
            role="menuitemradio"
            aria-checked={session.groupId === g.id}
            className={session.groupId === g.id ? 'cur' : undefined}
            onClick={() => { onClose(); if (session.groupId !== g.id) { log('rail-menu', { action: 'moveToGroup', sessionId: session.id, groupId: g.id }); void assignSessionToGroup(session.id, g.id) } }}
          >
            <TagGlyph />
            {g.name}
            <Tick on={session.groupId === g.id} />
          </button>
        ))}
        {projectGroups.length > 0 && <div className="rail-div" />}
        <button
          role="menuitemradio"
          aria-checked={!session.groupId}
          className={session.groupId ? undefined : 'cur'}
          onClick={() => { onClose(); if (session.groupId) { log('rail-menu', { action: 'ungroup', sessionId: session.id }); void assignSessionToGroup(session.id, null) } }}
        >
          <UngroupedGlyph />
          Ungrouped
          <Tick on={!session.groupId} />
        </button>
        <div className="rail-div" />
        <button className="mk-new" onClick={() => { onClose(); log('rail-menu', { action: 'moveToNewGroup', sessionId: session.id }); void moveToNewGroup() }}>
          <PlusGlyph />
          New group…
        </button>
      </RailSubMenu>
      {!session.worktree && !session.enteredWorktree && <MoveToWorktreeItem session={session} onClose={onClose} />}
    </>
  )
}

function MoveToWorktreeItem({ session, onClose }: { session: Session; onClose: () => void }) {
  const held = useStore((s) => moveHeldBy(s, session.projectId))
  const noGit = useStore((s) => s.gitInfo[session.projectId]?.isGit === false)
  const loadGitInfo = useStore((s) => s.loadGitInfo)
  const startMoveToWorktree = useStore((s) => s.startMoveToWorktree)
  useEffect(() => void loadGitInfo(session.projectId), [loadGitInfo, session.projectId])
  return (
    <button
      disabled={noGit}
      aria-disabled={held ? true : undefined}
      data-tip={noGit ? 'Not a git repo' : held ? moveHeldTip(held, session.id) : undefined}
      onClick={() => {
        if (held) return
        onClose()
        log('rail-menu', { action: 'moveToWorktree', sessionId: session.id })
        startMoveToWorktree(session.id)
      }}
    >
      <IsoMark />
      Move to new worktree…
      {held && !noGit && <span className="rm-meta">{MOVE_HELD}</span>}
    </button>
  )
}

function useDetachParent(session: Session): { title?: string | undefined; archived: boolean } {
  const listed = useStore((s) => parentOf(s.sessions, session))
  const shelved = useStore((s) => s.archivedSessions.find((x) => x.id === session.parentId))
  if (listed) return { title: listed.title, archived: false }
  return { title: shelved?.title, archived: !!shelved }
}

interface MenuProps {
  session: Session
  onClose: () => void
  onRename: () => void
}

function MenuItems({ session, pos, onClose, onRename, openSheet }: MenuProps & { pos: MenuPos; openSheet: (sheet: RowSheetKind) => void }) {
  const archiveSession = useStore((s) => s.archiveSession)
  const openScheduleForm = useStore((s) => s.openScheduleForm)
  const parent = useDetachParent(session)
  const kids = useStore((s) => childrenOf(s.sessions, session.id).length)
  const inWorktree = useStore((s) => inListedWorktree(s, session))

  return (
    <RailMenu pos={pos} onClose={onClose} className="ctx-menu">
      <button onClick={() => { onClose(); onRename() }}>
        <RenameGlyph />
        Rename
      </button>
      <button
        onClick={() => {
          onClose()
          log('rail-menu', { action: 'schedulePrompt', sessionId: session.id })
          openScheduleForm({ target: { kind: 'session', sessionId: session.id }, projectId: session.projectId })
        }}
      >
        <ScheduleGlyph />
        Schedule a prompt…
      </button>
      {}
      {session.parentId && (
        <button onClick={() => { onClose(); log('rail-menu', { action: 'detach', sessionId: session.id }); openSheet({ kind: 'detach', at: pos, parentTitle: parent.title }) }}>
          <NestUp /> {parent.title ? `Detach from “${parent.title}”…` : 'Detach from its parent…'}
        </button>
      )}
      {!session.parentId && !inWorktree && <GroupBand session={session} onClose={onClose} />}
      <IdleCompactSetting session={session} onClose={onClose} />
      <div className="rail-div" />
      <button
        onClick={() => {
          onClose()
          if (kids > 0) return openSheet({ kind: 'archive' })
          log('rail-menu', { action: 'archive', sessionId: session.id })
          void archiveSession(session.id)
        }}
      >
        <ArchiveGlyph />
        Archive
      </button>
      <button className="danger" onClick={() => { onClose(); openSheet({ kind: 'delete' }) }}>
        <DeleteGlyph />
        Delete
      </button>
    </RailMenu>
  )
}

export function SessionMenu({ session, pos, onClose, onRename }: MenuProps & { pos: MenuPos | null }) {
  const [sheet, setSheet] = useState<RowSheetKind | null>(null)
  return (
    <>
      {pos && <MenuItems session={session} pos={pos} onClose={onClose} onRename={onRename} openSheet={setSheet} />}
      {sheet && <RowSheet sheet={sheet} session={session} onClose={() => setSheet(null)} />}
    </>
  )
}
