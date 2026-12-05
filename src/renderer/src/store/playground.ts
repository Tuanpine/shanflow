// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { asProjectId, type Project } from '@shared/protocol'
import { playgroundPath } from '@shared/playground'

export const PLAYGROUND_ID = asProjectId('playground')

export const PLAYGROUND_NAME = 'Playground'

export const playgroundDir = (): string => playgroundPath(window.api.homeDir, window.api.platform)

export const playgroundListed = (projects: readonly Project[]): boolean => {
  const dir = playgroundDir()
  return projects.some((p) => p.path === dir)
}
