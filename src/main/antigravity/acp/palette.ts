// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentSummary, EngineSkill, SlashCommand } from '@shared/protocol'
import type { EnginePalette } from '../../ports'
import type { AcpSideHost } from './run-deps'
import type { AvailableCommand, SessionUpdate } from './wire/types'

type CommandsUpdate = Extract<SessionUpdate, { sessionUpdate: 'available_commands_update' }>

export function slashCommandOf(c: AvailableCommand): SlashCommand {
  const hint = c.input?.hint
  return { name: c.name.replace(/^\//, ''), description: c.description, source: 'builtin', kind: 'command', ...(hint ? { argumentHint: hint } : {}) }
}

const isCommands = (u: SessionUpdate): u is CommandsUpdate => u.sessionUpdate === 'available_commands_update'

export class AcpPalette implements EnginePalette {
  private readonly lists = new Map<string, SlashCommand[]>()

  public observe(sessionId: string, update: SessionUpdate): void {
    if (isCommands(update)) this.lists.set(sessionId, update.availableCommands.map(slashCommandOf))
  }

  public push(update: SessionUpdate, host: AcpSideHost): void {
    if (isCommands(update)) host.emit({ type: 'commands.updated', sessionId: host.sessionId, commands: this.commands(host.sessionId) })
  }

  public commands(sessionId: string): SlashCommand[] {
    return this.lists.get(sessionId) ?? []
  }

  public forget(sessionId: string): void {
    this.lists.delete(sessionId)
  }

  public skills(): Promise<EngineSkill[]> {
    return Promise.resolve([])
  }

  public setSkillEnabled(): Promise<void> {
    return Promise.reject(new Error('Antigravity keeps its own skills.'))
  }

  public agents(): Promise<AgentSummary[]> {
    return Promise.resolve([])
  }
}
