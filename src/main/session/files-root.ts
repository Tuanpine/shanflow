// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot } from '@shared/protocol'
import type { Ports } from '../ports'

export function isFilesRoot(ports: Pick<Ports, 'projectStore' | 'sessionStore'>, root: string): boolean {
  return (
    ports.projectStore.listProjects().some((p) => p.path === root) ||
    ports.sessionStore.listSessions().some((s) => sessionRoot(s) === root)
  )
}
