// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'
import type { SlashCommand } from './composer'

export type CommandsEvent = BaseEvent & { type: 'commands.updated'; commands: SlashCommand[] }

export interface CommandsApi {
  listCommands(sessionId: string): Promise<SlashCommand[]>
}
