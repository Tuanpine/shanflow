// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { KeepCookies, ProjectStore } from '../ports'

export interface KeepCookiesWriter {
  saveBrowserKeepCookies(projectId: string, on: boolean): unknown
}

export class ProjectKeepCookies implements KeepCookies {
  public constructor(
    private readonly projects: Pick<ProjectStore, 'findProjectByPath'>,
    private readonly writer: KeepCookiesWriter
  ) {}

  public keeps(projectPath: string): boolean {
    return this.projects.findProjectByPath(projectPath)?.browserKeepCookies !== false
  }

  public save(projectPath: string, on: boolean): void {
    const project = this.projects.findProjectByPath(projectPath)
    if (project) this.writer.saveBrowserKeepCookies(project.id, on)
  }
}
