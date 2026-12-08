// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'

export function openRevealed(id: string): void {
  const s = useStore.getState()
  const session = s.sessions.find((x) => x.id === id)
  const project = session && s.projects.find((p) => p.id === session.projectId)
  if (!s.revealOpenedSession || !session || !project) return void s.openSession(id)
  if (project.workspaceId !== s.activeWorkspaceId) s.switchWorkspace(project.workspaceId, id)
  else void s.openSession(id)
  useStore.setState((st) => {
    const groupCollapsed = { ...st.groupCollapsed }
    if (session.groupId) delete groupCollapsed[session.groupId]
    if (session.worktree) delete groupCollapsed[session.worktree.path]
    return { expanded: { ...st.expanded, [project.id]: true }, groupCollapsed }
  })
  requestAnimationFrame(() =>
    requestAnimationFrame(() => document.querySelector(`[data-session="${id}"]`)?.scrollIntoView({ block: 'nearest' }))
  )
}
