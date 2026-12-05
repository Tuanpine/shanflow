// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { join } from 'node:path'
import type { MachineIdentity } from '../../ports'
import type { AnalyticsPorts } from '../analytics-service'
import { electronActivityProbe } from './electron-activity-probe'
import { HttpUsageTransport } from './http-usage-transport'
import { JsonUsageStore } from './json-usage-store'

export function analyticsAdapters(userData: string, apiUrl: string, identity: MachineIdentity): AnalyticsPorts {
  return {
    store: new JsonUsageStore(join(userData, 'analytics.json')),
    transport: new HttpUsageTransport(apiUrl),
    activity: electronActivityProbe,
    identity
  }
}
