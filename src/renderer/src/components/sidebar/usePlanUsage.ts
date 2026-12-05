// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../../store'
import type { PlanUsage } from '@shared/protocol'

export function usePlanUsage(open: boolean): PlanUsage | undefined {
  const plan = useStore((s) => s.planUsage)
  const setPlanUsage = useStore((s) => s.setPlanUsage)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    const MAX_WARMUP_TRIES = 8
    const REFRESH_MS = 20_000
    const backoff = (): void => {
      if (attempt++ < MAX_WARMUP_TRIES)
        timer = setTimeout(poll, Math.min(4000, 500 * 2 ** attempt))
    }
    const poll = (): void => {
      window.api
        .getPlanUsage()
        .then((p) => {
          if (cancelled) return
          if (p) {
            setPlanUsage(p)
            attempt = 0
            timer = setTimeout(poll, REFRESH_MS)
          } else backoff()
        })
        .catch(() => {
          if (!cancelled) backoff()
        })
    }
    poll()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [setPlanUsage])

  useEffect(() => {
    if (open) window.api.getPlanUsage().then((p) => p && setPlanUsage(p)).catch(() => {})
  }, [open, setPlanUsage])

  return plan
}
