// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsidesApi, BridgeFn } from '@shared/protocol'
import { command } from './command'

export const asideCommands: { [K in keyof AsidesApi]: BridgeFn<K> } = {
  askAside: command('askAside'),
  stopAside: command('stopAside'),
  answerAsideLookup: command('answerAsideLookup'),
  prepareAside: command('prepareAside'),
  releaseAside: command('releaseAside'),
  listAsides: command('listAsides'),
  saveAside: command('saveAside'),
  deleteAside: command('deleteAside')
}
