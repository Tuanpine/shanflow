// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectLink } from '@shared/protocol'

export interface ProjectLinkStore {
  listLinks(): ProjectLink[]
  setLinksFor(projectId: string, partnerIds: string[]): ProjectLink[]
  dropLinksFor(projectId: string): void
}
