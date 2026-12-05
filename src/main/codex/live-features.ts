// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunFeatures } from './features'
import { RunRequests } from './run-requests'
import { SteerController } from './steer'
import { SubAgents } from './subagents'

export const LIVE_FEATURES: RunFeatures = {
  requests: (host) => new RunRequests(host),
  steer: (host) => new SteerController(host),
  subAgents: (host) => new SubAgents(host)
}
