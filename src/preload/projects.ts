// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BridgeFn, ProjectApi } from '@shared/protocol'
import { command } from './command'

export const projectCommands: { [K in keyof ProjectApi]: BridgeFn<K> } = {
  listProjects: command('listProjects'),
  addProject: command('addProject'),
  ensurePlayground: command('ensurePlayground'),
  isFolderEmpty: command('isFolderEmpty'),
  renameProject: command('renameProject'),
  removeProject: command('removeProject')
}
