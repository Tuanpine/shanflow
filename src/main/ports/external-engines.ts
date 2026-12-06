// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ExternalEngine } from '@shared/protocol'
import { ENGINE_NAME, EXTERNAL_ENGINES, capsOf } from '@shared/engines'
import type { ExternalEnginePort } from './external-engine'
import type { CodexEnginePort } from './codex-engine'
import type { EngineLimitFeed } from './engine-limit-feed'

type ExternalEngineHandles = {
  codexEngine?: CodexEnginePort | undefined
  antigravityEngine?: ExternalEnginePort | undefined
}

export function externalEngine(p: ExternalEngineHandles, e: ExternalEngine): ExternalEnginePort | undefined {
  const handles: Record<ExternalEngine, ExternalEnginePort | undefined> = { codex: p.codexEngine, antigravity: p.antigravityEngine }
  return handles[e]
}

export function externalEngines(p: ExternalEngineHandles): ExternalEnginePort[] {
  return EXTERNAL_ENGINES.flatMap((e) => externalEngine(p, e) ?? [])
}

export function limitFeed(p: ExternalEngineHandles, e: ExternalEngine): EngineLimitFeed | undefined {
  const feeds: Record<ExternalEngine, EngineLimitFeed | undefined> = { codex: p.codexEngine, antigravity: p.antigravityEngine?.limitFeed }
  return capsOf(e).limits ? feeds[e] : undefined
}

export const engineUnavailable = (e: ExternalEngine): string => `${ENGINE_NAME[e]} isn’t available in this build.`

export function requireExternalEngine(p: ExternalEngineHandles, e: ExternalEngine): ExternalEnginePort {
  const port = externalEngine(p, e)
  if (!port) throw new Error(engineUnavailable(e))
  return port
}
