// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Project } from '@shared/protocol'
import type { State } from '../../store/types'

export function selectMcpProject(s: State): Project | undefined {
  const bySelected = s.projects.find((p) => p.id === s.selectedProjectId)
  if (bySelected) return bySelected
  const sess = s.sessions.find((x) => x.id === s.activeId)
  return s.projects.find((p) => p.id === sess?.projectId)
}
