// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteSyncStatus } from '@shared/protocol'
import { capsOf } from '@shared/engines'
import { sessionEngineOf } from './context-window'
import type { State } from './types'

const OFF: RemoteSyncStatus = { state: 'off' }
const CODEX_OFF: RemoteSyncStatus = { state: 'off', scope: 'machine' }

export const isMachineRemote = (s: Partial<Pick<State, 'sessions'>>, sessionId: string | null): boolean =>
  capsOf(sessionEngineOf(s, sessionId)).remote === 'codex-env'

export function remoteStatusOf(
  s: Partial<Pick<State, 'sessions' | 'remoteSync' | 'codexRemote'>>,
  sessionId: string | null
): RemoteSyncStatus {
  if (isMachineRemote(s, sessionId)) return s.codexRemote ?? CODEX_OFF
  return (sessionId ? s.remoteSync?.[sessionId] : undefined) ?? OFF
}
