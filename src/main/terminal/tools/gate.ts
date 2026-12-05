// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { bashVerdict, type BashVerdict } from './bash-rules'
import type { TerminalAsk, TerminalCall, TerminalToolDeps } from './context'
import { terminalError } from './errors'

const NO_RULES = { allow: [], deny: [], ask: [] }

export class TerminalGate {
  public constructor(private readonly deps: Pick<TerminalToolDeps, 'askTerminal' | 'projectOf' | 'rules'>) {}

  public refuseInPlan(call: TerminalCall): void {
    if (call.mode === 'plan') throw terminalError.planMode()
  }

  public async verdict(sessionId: string, command: string): Promise<BashVerdict | undefined> {
    const project = this.deps.projectOf(sessionId)
    if (project === undefined || !this.deps.rules) return undefined
    const rules = await this.deps.rules.forProject(project).catch(() => NO_RULES)
    return bashVerdict(command, rules)
  }

  public async confirm(call: TerminalCall, ask: TerminalAsk, rule?: BashVerdict['verdict']): Promise<void> {
    const spared = call.mode === 'bypass' || rule === 'allow'
    if (spared && rule !== 'ask') return
    if ((await this.deps.askTerminal(call.sessionId, ask, call.signal)) === 'deny') throw terminalError.declined()
  }
}
