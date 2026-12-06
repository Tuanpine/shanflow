// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionMode } from '@shared/protocol'
import type { AgyProfile } from './agy-profile'
import type { AcpConnection } from './wire/connection'
import type { SessionConfigOption, SessionState, SessionUpdate } from './wire/types'

type ModeState = Pick<SessionState, 'modes' | 'configOptions'>

export class ModeTable {
  private options: SessionConfigOption[]
  private current: string | undefined

  public constructor(
    private readonly profile: AgyProfile,
    state: ModeState
  ) {
    this.options = state.configOptions ?? []
    this.current = state.modes?.currentModeId ?? this.optionOf('mode')?.currentValue
  }

  public idOf(mode: PermissionMode): string | undefined {
    return mode === 'bypass' ? undefined : (this.profile.modeIds[mode] ?? undefined)
  }

  public async apply(conn: AcpConnection, sessionId: string, mode: PermissionMode, signal?: AbortSignal): Promise<void> {
    const id = this.idOf(mode)
    if (id === undefined || id === this.current) return
    if (this.profile.modeVia === 'set_mode') {
      await conn.request('session/set_mode', { sessionId, modeId: id }, signal)
      this.current = id
    } else if (this.profile.modeVia === 'config') {
      await this.configure(conn, sessionId, ['mode', id], signal)
    }
  }

  public async configure(conn: AcpConnection, sessionId: string, [category, value]: [category: string, value: string | undefined], signal?: AbortSignal): Promise<void> {
    const option = this.optionOf(category)
    if (value === undefined || !option || option.currentValue === value || !option.options.some((o) => o.value === value)) return
    const result = await conn.request<{ configOptions?: SessionConfigOption[] }>('session/set_config_option', { sessionId, configId: option.id, value }, signal)
    this.replace(result.configOptions ?? this.options.map((o) => (o === option ? { ...o, currentValue: value } : o)))
  }

  public observe(update: SessionUpdate): void {
    if (update.sessionUpdate === 'current_mode_update') this.current = update.currentModeId
    else if (update.sessionUpdate === 'config_option_update') this.replace(update.configOptions)
  }

  public get configOptions(): readonly SessionConfigOption[] {
    return this.options
  }

  private replace(options: SessionConfigOption[]): void {
    this.options = options
    this.current = this.optionOf('mode')?.currentValue ?? this.current
  }

  private optionOf(category: string): SessionConfigOption | undefined {
    return this.options.find((o) => o.category === category)
  }
}
