// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { unhideSession } from '../../session-nav'

export function revealOpened(id: string): void {
  const s = useStore.getState()
  const session = s.sessions.find((x) => x.id === id)
  if (!s.revealOpenedSession || !session || s.activeId !== id) return
  unhideSession(s, session, { sidebar: false })
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.querySelector(`[data-session="${id}"]`)?.scrollIntoView({ block: 'nearest' }))
  )
}

export function openRevealed(id: string): void {
  const s = useStore.getState()
  const session = s.sessions.find((x) => x.id === id)
  const project = session && s.projects.find((p) => p.id === session.projectId)
  if (s.revealOpenedSession && project && project.workspaceId !== s.activeWorkspaceId) s.switchWorkspace(project.workspaceId, id)
  else void s.openSession(id)
  revealOpened(id)
}
