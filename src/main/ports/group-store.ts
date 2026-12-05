// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AssignResult, Group, GroupResult, Project } from '@shared/protocol'

export interface GroupStore {
  listGroups(): Group[]
  createGroup(projectId: string, name: string): GroupResult
  renameGroup(groupId: string, name: string): GroupResult
  removeGroup(groupId: string): void
  assignSessionToGroup(sessionId: string, groupId: string | null): AssignResult
  saveGroupOrder(projectId: string, orderedIds: string[]): Project | undefined
}
