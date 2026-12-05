// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { ExternalEngine, PlanUsageSample } from '@shared/protocol'
import { useStore } from '../../store'

export function useEngineLimitHistory(engine: ExternalEngine, enabled = true): PlanUsageSample[] {
  const limits = useStore((s) => s.engineLimits[engine])
  const [history, setHistory] = useState<PlanUsageSample[]>([])

  useEffect(() => {
    if (!enabled) return
    let disposed = false
    window.api
      .getEngineLimitHistory(engine)
      .then((samples) => {
        if (!disposed && samples) setHistory(samples)
      })
      .catch(() => undefined)
    return () => {
      disposed = true
    }
  }, [engine, enabled, limits])

  return history
}
