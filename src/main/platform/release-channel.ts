// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReleaseChannel } from '@shared/protocol'

export interface ChannelFacts {
  baked: string
  packaged: boolean
  flavor: string
  forced: boolean
}

export function resolveReleaseChannel(facts: ChannelFacts): ReleaseChannel {
  const baked = facts.baked === 'eap' || facts.baked === 'stable' ? facts.baked : null
  if (facts.forced) return baked ?? 'stable'
  return baked && facts.packaged && facts.flavor === 'shanflow' ? baked : 'dev'
}
