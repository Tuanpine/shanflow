// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId } from '@shared/protocol'
import type { State } from '../types'
import type { Slice } from './kit'
import { trace } from '../../components/lib/trace'
import { usage } from '../../usage'

const log = trace('sidebar')
const KEY = 'projectFocus'

export interface ProjectFocusSlice {
  projectFocus: Record<string, ProjectId>
  focusProject(id: ProjectId | null): void
}

function readFocus(): Record<string, ProjectId> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' ? (v as Record<string, ProjectId>) : {}
  } catch {
    return {}
  }
}

const without = (focus: Record<string, ProjectId>, ws: string): Record<string, ProjectId> => {
  const { [ws]: _gone, ...rest } = focus
  return rest
}

export function focusedProject(s: Pick<State, 'projectFocus' | 'activeWorkspaceId' | 'projects'>): ProjectId | null {
  const id = s.projectFocus[s.activeWorkspaceId]
  return id && s.projects.some((p) => p.id === id && p.workspaceId === s.activeWorkspaceId) ? id : null
}

function endFocusOnLeave(s: State, prev: State): Record<string, ProjectId> | null {
  if (s.activeId === prev.activeId || !s.activeId) return null
  const project = s.projects.find((p) => p.id === s.sessions.find((x) => x.id === s.activeId)?.projectId)
  const focus = project && s.projectFocus[project.workspaceId]
  return focus && focus !== project.id ? without(s.projectFocus, project.workspaceId) : null
}

export const createProjectFocusSlice: Slice<ProjectFocusSlice> = (set, get, store) => {
  store.subscribe((s, prev) => {
    const ended = endFocusOnLeave(s, prev)
    if (ended) {
      log('focus-end', { via: 'open-session' })
      set({ projectFocus: ended })
    } else if (s.projectFocus !== prev.projectFocus) localStorage.setItem(KEY, JSON.stringify(s.projectFocus))
  })
  return {
    projectFocus: readFocus(),
    focusProject: (id) => {
      const s = get()
      log('focus', { projectId: id })
      if (!id) return set({ projectFocus: without(s.projectFocus, s.activeWorkspaceId) })
      usage.count('project.focused')
      set({ projectFocus: { ...s.projectFocus, [s.activeWorkspaceId]: id }, expanded: { ...s.expanded, [id]: true } })
      s.selectProject(id)
    }
  }
}
