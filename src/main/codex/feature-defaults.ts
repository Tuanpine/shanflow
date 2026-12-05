// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RequestsPort, RunFeatures, SteerPort, SubAgentsPort } from './features'
import { failClosedReply } from './server-requests'

const noop = (): void => undefined

const M1_REQUESTS: RequestsPort = {
  handle: (req) => Promise.resolve(failClosedReply(req)),
  observe: () => false,
  cancelAll: noop,
  cancelThreads: noop
}

const M1_STEER: SteerPort = {
  push: () => Promise.reject(new Error('steer unavailable')),
  folded: () => undefined,
  recoverOnStop: () => [],
  returnUnfolded: () => []
}

const M1_SUB_AGENTS: SubAgentsPort = {
  spawned: noop,
  reengaged: noop,
  parentFrame: noop,
  childFrame: noop,
  openCards: () => [],
  settleStopped: noop,
  handOff: noop,
  stop: () => Promise.resolve(),
  dispose: noop
}

export const M1_FEATURES: RunFeatures = {
  requests: () => M1_REQUESTS,
  steer: () => M1_STEER,
  subAgents: () => M1_SUB_AGENTS
}
