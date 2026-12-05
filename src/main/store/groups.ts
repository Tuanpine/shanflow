// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import {
  asGroupId,
  asProjectId,
  SCHEMA_VERSION,
  type AssignResult,
  type Group,
  type GroupResult,
  type Project
} from '@shared/protocol'
import type { Persistence } from './store'

const UNGROUPED = 'ungrouped'

const foldName = (name: string): string => name.trim().toLowerCase()

export class GroupsStore {
  constructor(private readonly persist: Persistence) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  listGroups(): Group[] {
    return [...this.data.groups]
  }

  private nameTaken(projectId: string, name: string, exceptId?: string): boolean {
    const folded = foldName(name)
    return (
      this.data.groups.some((g) => g.projectId === projectId && g.id !== exceptId && foldName(g.name) === folded) ||
      this.data.worktrees.some((w) => w.projectId === projectId && !w.agentEntered && foldName(w.name) === folded)
    )
  }

  createGroup(projectId: string, name: string): GroupResult {
    const trimmed = name.trim()
    if (!trimmed) return { ok: false, reason: 'empty' }
    if (foldName(trimmed) === UNGROUPED) return { ok: false, reason: 'reserved' }
    if (this.nameTaken(projectId, trimmed)) return { ok: false, reason: 'duplicate' }
    const group: Group = {
      id: asGroupId(randomUUID()),
      projectId: asProjectId(projectId),
      name: trimmed,
      createdAt: Date.now(),
      schemaVersion: SCHEMA_VERSION
    }
    this.data.groups.push(group)
    this.persist.flush()
    return { ok: true, group }
  }

  renameGroup(groupId: string, name: string): GroupResult {
    const group = this.data.groups.find((g) => g.id === groupId)
    if (!group) return { ok: false, reason: 'missing' }
    const trimmed = name.trim()
    if (!trimmed) return { ok: false, reason: 'empty' }
    if (foldName(trimmed) === UNGROUPED) return { ok: false, reason: 'reserved' }
    if (this.nameTaken(group.projectId, trimmed, groupId)) return { ok: false, reason: 'duplicate' }
    group.name = trimmed
    this.persist.flush()
    return { ok: true, group }
  }

  removeGroup(groupId: string): void {
    this.data.groups = this.data.groups.filter((g) => g.id !== groupId)
    for (const session of this.data.sessions) {
      if (session.groupId === groupId) delete session.groupId
    }
    this.persist.flush()
  }

  saveGroupOrder(projectId: string, orderedIds: string[]): Project | undefined {
    const project = this.data.projects.find((p) => p.id === projectId)
    if (!project) return undefined
    project.groupOrder = orderedIds
    this.persist.flush()
    return project
  }

  assignSessionToGroup(sessionId: string, groupId: string | null): AssignResult {
    const session = this.data.sessions.find((s) => s.id === sessionId)
    if (!session) return { ok: false, reason: 'missing' }
    if (groupId === null) {
      delete session.groupId
      this.persist.flush()
      return { ok: true }
    }
    const group = this.data.groups.find((g) => g.id === groupId)
    if (!group) return { ok: false, reason: 'missing' }
    if (group.projectId !== session.projectId) return { ok: false, reason: 'cross-project' }
    session.groupId = asGroupId(groupId)
    this.persist.flush()
    return { ok: true }
  }
}
