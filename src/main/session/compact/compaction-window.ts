// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import { AUTO_COMPACT_DEFAULT_WINDOW } from '@shared/protocol'
import type { Ports } from '../../ports'
import { AutoCompactCalibrator } from './autocompact-calibrator'
import type { TurnConfigResolver } from '../turn/turn-config'

type CompactionWindowResolverPorts = Pick<Ports, 'sessionStore'>

export class CompactionWindowResolver {
  private calibrator = new AutoCompactCalibrator()
  private applied = new Map<string, number>()

  public constructor(
    private ports: CompactionWindowResolverPorts,
    private config: TurnConfigResolver
  ) {}

  public windowFor(sessionId: string): number | undefined {
    const session = this.ports.sessionStore.getSession(sessionId)
    if (!session) {
      this.applied.set(sessionId, baselineWindow())
      return undefined
    }
    return this.windowForSession(session)
  }

  private windowForSession(session: Session): number | undefined {
    const ceiling = this.config.effectiveOptions(session).autoCompactCeiling
    const window = ceiling > 0 ? this.calibrator.windowFor(ceiling, session.lastModelWindow) : undefined
    this.applied.set(session.id, window ?? baselineWindow())
    return window
  }

  public liveWindowFor(sessionId: string): number {
    return this.windowFor(sessionId) ?? baselineWindow()
  }

  public ceilingEnvFor(sessionId: string): Record<string, string> {
    return ceilingEnv(this.windowFor(sessionId))
  }

  public ceilingEnvForSession(session: Session): Record<string, string> {
    return ceilingEnv(this.windowForSession(session))
  }

  public hasCeiling(sessionId: string): boolean {
    const session = this.ports.sessionStore.getSession(sessionId)
    return !!session && this.config.effectiveOptions(session).autoCompactCeiling > 0
  }

  public observe(threshold: number, sessionId: string): void {
    const applied = this.applied.get(sessionId) ?? baselineWindow()
    const model = this.ports.sessionStore.getSession(sessionId)?.lastModelWindow
    this.calibrator.observe(threshold, model ? Math.min(applied, model) : applied)
  }

  public forget(sessionId: string): void {
    this.applied.delete(sessionId)
  }
}

function ceilingEnv(window: number | undefined): Record<string, string> {
  return window ? { CLAUDE_CODE_AUTO_COMPACT_WINDOW: String(window) } : {}
}

function baselineWindow(): number {
  const fromEnv = Number(process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW)
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : AUTO_COMPACT_DEFAULT_WINDOW
}
