// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId } from './brand'

export interface ProjectLink {
  a: ProjectId
  b: ProjectId
}

export function normalizeLink(x: ProjectId, y: ProjectId): ProjectLink {
  return x < y ? { a: x, b: y } : { a: y, b: x }
}

export function linkedProjectIds(links: readonly ProjectLink[], projectId: ProjectId): ProjectId[] {
  const partners: ProjectId[] = []
  for (const l of links) {
    if (l.a === projectId) partners.push(l.b)
    else if (l.b === projectId) partners.push(l.a)
  }
  return partners
}

export function messagingProjectScope(
  links: readonly ProjectLink[],
  projectId: ProjectId
): Set<ProjectId> {
  return new Set([projectId, ...linkedProjectIds(links, projectId)])
}

export interface ProjectLinkApi {
  listProjectLinks(): Promise<ProjectLink[]>
  setProjectLinks(projectId: ProjectId, partnerIds: ProjectId[]): Promise<ProjectLink[]>
}
