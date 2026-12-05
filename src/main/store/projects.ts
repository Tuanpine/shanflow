// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { type Project } from '@shared/protocol'
import type { Persistence } from './store'

export class ProjectsStore {
  constructor(private readonly persist: Persistence) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  listProjects(): Project[] {
    return [...this.data.projects].sort((a, b) => a.name.localeCompare(b.name))
  }

  getProject(id: string): Project | undefined {
    return this.data.projects.find((p) => p.id === id)
  }

  findProjectByPath(path: string): Project | undefined {
    return this.data.projects.find((p) => p.path === path)
  }

  upsertProject(project: Project): void {
    const i = this.data.projects.findIndex((p) => p.id === project.id)
    if (i >= 0) this.data.projects[i] = project
    else this.data.projects.push(project)
    this.persist.flush()
  }

  deleteProject(id: string): void {
    this.data.projects = this.data.projects.filter((p) => p.id !== id)
    this.data.sessions = this.data.sessions.filter((s) => s.projectId !== id)
    this.data.groups = this.data.groups.filter((g) => g.projectId !== id)
    this.data.projectLinks = this.data.projectLinks.filter((l) => l.a !== id && l.b !== id)
    this.persist.flush()
  }
}
