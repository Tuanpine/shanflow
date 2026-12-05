// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import {
  asWorkspaceId,
  DEFAULT_WORKSPACE_ID,
  SCHEMA_VERSION,
  WORKSPACE_COLORS,
  type Workspace,
  type WorkspaceColor,
  type WorkspaceId,
  type WorkspaceTabs
} from '@shared/protocol'
import { nextWorkspaceColor, normalizeTabs } from './store-migration'
import type { Persistence } from './store'

export class WorkspacesStore {
  constructor(private readonly persist: Persistence) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  listWorkspaces(): Workspace[] {
    return [...this.data.workspaces]
  }

  getWorkspaceTabs(): WorkspaceTabs {
    return { ...this.data.workspaceTabs }
  }

  getActiveWorkspaceId(): WorkspaceId {
    return this.data.workspaceTabs.activeId
  }

  saveWorkspaceTabs(tabs: WorkspaceTabs): void {
    this.data.workspaceTabs = tabs
    normalizeTabs(this.data)
    this.persist.flush()
  }

  createWorkspace(name: string): Workspace {
    const ws: Workspace = {
      id: asWorkspaceId(randomUUID()),
      name: name.trim() || 'New workspace',
      createdAt: Date.now(),
      color: nextWorkspaceColor(this.data.workspaces),
      schemaVersion: SCHEMA_VERSION
    }
    this.data.workspaces.push(ws)
    this.persist.flush()
    return ws
  }

  renameWorkspace(workspaceId: string, name: string): void {
    const ws = this.data.workspaces.find((w) => w.id === workspaceId)
    if (!ws) return
    ws.name = name.trim() || ws.name
    this.persist.flush()
  }

  public setWorkspaceColor(workspaceId: string, color: WorkspaceColor): void {
    const ws = this.data.workspaces.find((w) => w.id === workspaceId)
    if (!ws || !WORKSPACE_COLORS.includes(color)) return
    ws.color = color
    this.persist.flush()
  }

  removeWorkspace(workspaceId: string): WorkspaceTabs {
    if (workspaceId === DEFAULT_WORKSPACE_ID) return this.getWorkspaceTabs()
    this.data.workspaces = this.data.workspaces.filter((w) => w.id !== workspaceId)
    this.data.workspaceTabs.openIds = this.data.workspaceTabs.openIds.filter(
      (id) => id !== workspaceId
    )
    if (this.data.workspaceTabs.activeId === workspaceId) {
      this.data.workspaceTabs.activeId = DEFAULT_WORKSPACE_ID
    }
    normalizeTabs(this.data)
    this.persist.flush()
    return this.getWorkspaceTabs()
  }

  moveProjectToWorkspace(projectId: string, workspaceId: string): void {
    const project = this.data.projects.find((p) => p.id === projectId)
    if (!project || !this.data.workspaces.some((w) => w.id === workspaceId)) return
    if (project.workspaceId === workspaceId) return
    project.workspaceId = asWorkspaceId(workspaceId)
    this.data.projectLinks = this.data.projectLinks.filter(
      (l) => l.a !== projectId && l.b !== projectId
    )
    this.persist.flush()
  }
}
