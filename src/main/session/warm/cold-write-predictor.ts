// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AtRiskEntry,
  ColdWriteReason,
  ColdWriteRisk,
  OptionOverrides,
  Session,
  WarmDescriptor
} from '@shared/protocol'
import { coldWriteFloor } from '@shared/protocol'
import { isClaudeSession } from '@shared/engines'
import { turnConfigFingerprint } from '../../stats/turn-fingerprint'
import type { Ports } from '../../ports'
import type { TurnConfigResolver } from '../turn/turn-config'
import { requireSession } from '../session-lookup'
import { EXPIRED_ROSTER_MAX_IDLE_MS, PARK_TTL_MS, WARM_NOTICE_MS } from './warm-park-timing'

type ColdWritePredictorPorts = Pick<Ports, 'sessionStore'>

export class ColdWritePredictor {
  public constructor(
    private readonly ports: ColdWritePredictorPorts,
    private readonly config: TurnConfigResolver,
    private readonly warmOf: (sessionId: string) => WarmDescriptor | undefined
  ) {}

  public coldWriteRisk(sessionId: string, perCall: OptionOverrides = {}): ColdWriteRisk {
    const session = requireSession(this.ports, sessionId)
    if (!isClaudeSession(session)) return { atRisk: false }
    const config = this.config.resolveTurnConfig(session, perCall)
    const nextFp = turnConfigFingerprint(config)
    const estTokens = session.lastContextTokens
    const risk = (reason?: ColdWriteReason): ColdWriteRisk => ({
      atRisk: reason !== undefined,
      ...(reason ? { reason } : {}),
      ...(estTokens ? { estTokens } : {})
    })
    const warm = this.warmOf(sessionId)
    if (!warm) {
      const persisted = session.lastWarm
      if (persisted && Date.now() - persisted.at > PARK_TTL_MS) return risk('idle-expired')
      return risk('reopened')
    }
    if (Date.now() - warm.at > PARK_TTL_MS) return risk('idle-expired')
    if (warm.fingerprint !== nextFp) return risk('config-changed')
    if (warm.model !== config.model) return risk('model-changed')
    return risk()
  }

  public compactionBurnReason(sessionId: string, perCall: OptionOverrides = {}): ColdWriteReason | undefined {
    const risk = this.coldWriteRisk(sessionId, perCall)
    if (!risk.atRisk || (risk.estTokens ?? 0) < this.floorOf(requireSession(this.ports, sessionId), perCall)) return undefined
    return risk.reason
  }

  public overFloor(session: Session): boolean {
    return isClaudeSession(session) && (session.lastContextTokens ?? 0) >= this.floorOf(session)
  }

  private floorOf(session: Session, perCall: OptionOverrides = {}): number {
    return coldWriteFloor(this.config.resolveTurnConfig(session, perCall).model)
  }

  public atRiskRoster(): AtRiskEntry[] {
    const now = Date.now()
    const roster: AtRiskEntry[] = []
    for (const session of this.ports.sessionStore.listSessions()) {
      if (session.archived) continue
      const entry = this.classifyAtRisk(session, now)
      if (entry) roster.push(entry)
    }
    return roster
  }

  private classifyAtRisk(session: Session, now: number): AtRiskEntry | null {
    if (!isClaudeSession(session)) return null
    const tokens = session.lastContextTokens
    if (tokens == null || tokens < this.floorOf(session)) return null
    const warmAt = this.warmOf(session.id)?.at ?? session.lastWarm?.at
    if (warmAt == null) return null
    const expiresAt = warmAt + PARK_TTL_MS
    const remaining = expiresAt - now
    if (remaining <= 0) {
      if (now - session.lastActiveAt > EXPIRED_ROSTER_MAX_IDLE_MS) return null
      return { sessionId: session.id, tokens, band: 'expired' }
    }
    if (remaining <= WARM_NOTICE_MS)
      return { sessionId: session.id, tokens, band: 'expiring', warmExpiresAt: expiresAt }
    return null
  }
}
