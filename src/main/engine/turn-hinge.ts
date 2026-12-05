// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME, isCodexAgentSessionId, isCodexModel } from '@shared/codex'
import type { AgentRun, AgentTurns, StartTurnParams } from '../ports'

type StartTurnFn = (p: StartTurnParams) => AgentRun
type ReviveRunFn = AgentTurns['reviveRun']
type OpenAsideForkFn = NonNullable<AgentTurns['openAsideFork']>

export function routeStartTurn(claude: StartTurnFn, codex: StartTurnFn): StartTurnFn {
  return (p) => {
    const resumes = p.resume === undefined ? p.engine : isCodexAgentSessionId(p.resume) ? 'codex' : 'claude'
    if (resumes !== p.engine)
      throw new Error(`A ${ENGINE_NAME[p.engine]} turn can't resume a ${ENGINE_NAME[resumes]} conversation.`)
    return p.engine === 'codex' ? codex(p) : claude(p)
  }
}

export function claudeOnlyRevive(revive: ReviveRunFn): ReviveRunFn {
  return (p) => {
    if (p.engine === 'codex') throw new Error('reviveRun is Claude-only')
    return revive(p)
  }
}

export function claudeOnlyAsideFork(open: OpenAsideForkFn): OpenAsideForkFn {
  return (p) => {
    if (isCodexModel(p.model)) throw new Error('openAsideFork is Claude-only')
    return open(p)
  }
}
