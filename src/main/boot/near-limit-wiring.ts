// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, PlanUsage } from '@shared/protocol'
import type { Ports } from '../ports'
import type { PlanAccount } from '../ports/near-limit-ledger'
import { NearLimitMonitor } from '../session/plan/near-limit-monitor'
import { nearLimitNotifier } from '../session/plan/near-limit-notifier'
import { nearLimitHeadroom } from '../session/plan/headroom'
import { claudeBatch, claudeWall } from '../session/plan/claude-limit-readings'
import type { LimitReading } from '../session/plan/limit-reading'

export interface NearLimitWiring {
  readonly monitor: NearLimitMonitor
  tap(e: AgentEvent): void
}

export interface ClaudeReadings {
  onFreshReading(reader: (usage: PlanUsage, account: PlanAccount) => void): () => void
}

export function wireNearLimit(ports: Ports, emit: (e: AgentEvent) => void, claude: ClaudeReadings): NearLimitWiring {
  const notify = nearLimitNotifier(ports.codexEngine, () => ports.settings.getSettings().notifyOnNeedsYou)
  const monitor = new NearLimitMonitor(ports.nearLimitLedger!, emit, notify, nearLimitHeadroom)
  let latest: LimitReading[] = []
  claude.onFreshReading((usage, account) => {
    const batch = claudeBatch(usage, account)
    latest = batch.readings
    monitor.onReadings(batch)
  })
  return {
    monitor,
    tap: (e) => {
      if (e.type !== 'rate.limit' || e.status !== 'rejected') return
      monitor.onWall(claudeWall(e.limitType, e.resetsAt, latest, monitor.standing()))
    }
  }
}
