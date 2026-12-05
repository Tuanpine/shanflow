// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useShallow } from 'zustand/react/shallow'
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore } from '../../store'
import { ENGINE_MARK } from '../icons'
import { markRule } from './mark-rule'

export function useEngineMarks(): boolean {
  const [sessions, archived, auth] = useStore(useShallow((s) => [s.sessions, s.archivedSessions, s.engineAuth] as const))
  return markRule(sessions.concat(archived), auth)
}

export function EngineMark({ engine, className }: { engine: AgentEngine; className: string }) {
  const Mark = ENGINE_MARK[engine]
  return (
    <>
      <Mark className={className} aria-hidden="true" />
      <span className="vh"> · {ENGINE_NAME[engine]} session</span>
    </>
  )
}
