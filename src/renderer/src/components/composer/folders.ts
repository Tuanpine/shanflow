// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionRoot } from '@shared/protocol'
import { useStore } from '../../store'
import { homeRelative } from '../settings/ProjectGeneralPanel'

export interface Folders {
  project: string | undefined
  dirs: string[]
  add(): void
  remove(dir: string): void
}

const NONE: string[] = []

export const folderParent = (path: string): string =>
  homeRelative(path.replace(/[\\/]+[^\\/]*[\\/]*$/, ''), window.api.homeDir)

export function useFolders(sessionId: string | null, newProjectId?: string): Folders {
  const session = useStore((s) => (newProjectId === undefined ? s.sessions.find((x) => x.id === sessionId) : undefined))
  const newProject = useStore((s) => (newProjectId ? s.projects.find((p) => p.id === newProjectId)?.path : undefined))
  const newDirs = useStore((s) => s.newDirs)
  const addSessionDir = useStore((s) => s.addSessionDir)
  const removeSessionDir = useStore((s) => s.removeSessionDir)
  const addNewDir = useStore((s) => s.addNewDir)
  const removeNewDir = useStore((s) => s.removeNewDir)
  if (!session) return { project: newProject, dirs: newDirs, add: () => void addNewDir(), remove: removeNewDir }
  return {
    project: sessionRoot(session),
    dirs: session.extraDirs ?? NONE,
    add: () => void addSessionDir(session.id),
    remove: (dir) => void removeSessionDir(session.id, dir)
  }
}
