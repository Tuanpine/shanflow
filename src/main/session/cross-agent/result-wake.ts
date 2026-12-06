// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WakeTask } from '@shared/protocol'
import type { AgentRun, Ports, SteerControl } from '../../ports'
import { logger } from '../../platform/logger'
import { takesNoAppPrompts } from '../session-lookup'
import { liveSteering } from '../turn/live-steering'
import type { SteerPush } from '../turn/turn-dispatch'
import type { TurnRequest } from '../turn/turn-runner'

const log = logger('cross-agent')

export interface ResultWakeDeps {
  ports: Pick<Ports, 'sessionStore' | 'enginePolicy'>
  runs: {
    liveRun(sessionId: string): AgentRun | undefined
    isStopped(sessionId: string): boolean
    isRunning(sessionId: string): boolean
    released(sessionId: string): Promise<void>
  }
  pushSteer(steering: SteerControl, steer: SteerPush): Promise<void>
  runTurn(req: TurnRequest): void
}

export function wakeWithResult(deps: ResultWakeDeps, sessionId: string, prompt: string, wake: WakeTask): void {
  if (takesNoAppPrompts(deps.ports, sessionId)) {
    log.warn(`[${sessionId.slice(0, 8)}] ${wake.taskId}: not sent, the session takes no prompts from the app`)
    return
  }
  const steering = liveSteering(deps.runs, sessionId)
  if (steering) {
    void deps.pushSteer(steering, { sessionId, prompt }).catch(() => whenFree(deps, sessionId, prompt, wake))
    return
  }
  if (deps.runs.isRunning(sessionId)) return whenFree(deps, sessionId, prompt, wake)
  try {
    deps.runTurn({ sessionId, prompt, perCall: {}, wake: [wake] })
  } catch (err) {
    log.warn(`[${sessionId.slice(0, 8)}] ${wake.taskId}: its result couldn't start a turn: ${err instanceof Error ? err.message : String(err)}`)
  }
}

function whenFree(deps: ResultWakeDeps, sessionId: string, prompt: string, wake: WakeTask): void {
  void deps.runs.released(sessionId).then(() => wakeWithResult(deps, sessionId, prompt, wake))
}
