// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { PlanUsage, PlanUsageSample } from '@shared/protocol'

const REFRESH_MS = 20_000
const WARMUP_BASE_MS = 1_000
const MAX_WARMUP_TRIES = 8

export function usePlanUsage(): { plan: PlanUsage | null; history: PlanUsageSample[]; ready: boolean } {
  const [plan, setPlan] = useState<PlanUsage | null>(null)
  const [history, setHistory] = useState<PlanUsageSample[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let disposed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let warmupTries = 0

    const tick = async (): Promise<void> => {
      let reading: PlanUsage | null = null
      try {
        reading = await window.api.getPlanUsage()
        if (disposed) return
        setPlan(reading)
        setReady(true)
        if (reading) {
          const samples = await window.api.getPlanUsageHistory()
          if (disposed) return
          setHistory(samples)
        }
      } catch {
      }
      if (disposed) return
      if (reading) timer = setTimeout(() => void tick(), REFRESH_MS)
      else if (warmupTries++ < MAX_WARMUP_TRIES)
        timer = setTimeout(() => void tick(), WARMUP_BASE_MS * 2 ** Math.min(warmupTries, 3))
    }

    void tick()
    return () => {
      disposed = true
      if (timer) clearTimeout(timer)
    }
  }, [])

  return { plan, history, ready }
}
