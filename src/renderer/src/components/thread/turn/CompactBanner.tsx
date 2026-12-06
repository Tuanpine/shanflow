// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../../store'
import { turnRunning } from '../../../store/session-status'
import { sessionEngineOf } from '../../../store/context-window'
import { DEFAULT_CONTEXT_WINDOW, LARGE_CONTEXT_WINDOW } from '@shared/protocol'
import { ComposeBanner } from '../banners/ComposeBanner'

const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))
const NEAR = 0.9

export function CompactBanner({ sessionId }: { sessionId: string }) {
  const usage = useStore((s) => s.usage[sessionId])
  const compacting = useStore((s) => s.runPhase[sessionId]?.compacting)
  const running = useStore((s) => turnRunning(s, sessionId))
  const compact = useStore((s) => s.compact)
  const external = useStore((s) => sessionEngineOf(s, sessionId) !== 'claude')

  const windowSize = usage && usage.contextWindow > 0 ? usage.contextWindow : DEFAULT_CONTEXT_WINDOW
  const tokens = usage?.contextTokens ?? 0
  const canEscalate = windowSize < LARGE_CONTEXT_WINDOW

  if (external || compacting || running || !canEscalate) return null
  if (tokens < windowSize * NEAR) return null

  const over = tokens >= windowSize
  return (
    <ComposeBanner
      tone={over ? 'danger' : 'warn'}
      word={over ? 'Context window full' : 'Context almost full'}
      message={`— ${fmt(tokens)} / ${fmt(windowSize)} tokens. ${
        over ? 'Sends will fail until you compact.' : 'Compact to keep room.'
      }`}
      action={{ label: 'Compact now', onClick: () => compact(sessionId) }}
    />
  )
}
