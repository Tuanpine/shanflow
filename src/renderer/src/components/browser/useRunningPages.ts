// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { BrowserPage, SmartRunView } from '@shared/protocol'
import { useStore } from './state/bound'
import { lastServedBy, runningPages, type RunningPage } from './runningPages'
import { inFolder, runWorktreeOf } from '../smartrun/runFolder'

const NO_RUNS: SmartRunView[] = []

function useProjectRuns(sessionId: string): SmartRunView[] {
  const projectId = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.projectId ?? null)
  const runs = useStore((s) => (projectId ? s.smartRuns[projectId] : undefined))
  const folder = useStore((s) => runWorktreeOf(s, sessionId)?.path)
  const load = useStore((s) => s.loadSmartRuns)
  useEffect(() => {
    if (projectId && !runs) void load(projectId)
  }, [projectId, runs, load])
  return useMemo(() => (runs ? inFolder(runs, folder) : NO_RUNS), [runs, folder])
}

function useRunOutput(runs: readonly SmartRunView[]): Record<string, string[]> {
  return useStore(
    useShallow((s) => {
      const out: Record<string, string[]> = {}
      for (const run of runs) {
        const steps = s.smartRunOutput[run.id]
        if (steps) out[run.id] = steps
      }
      return out
    })
  )
}

export function useRunningPages(sessionId: string, open: readonly BrowserPage[]): RunningPage[] {
  const runs = useProjectRuns(sessionId)
  const output = useRunOutput(runs)
  return useMemo(() => runningPages(runs, output, open), [runs, output, open])
}

export function useLastServed(sessionId: string, url: string): SmartRunView | undefined {
  const runs = useProjectRuns(sessionId)
  const output = useRunOutput(runs)
  return useMemo(() => lastServedBy(runs, output, url), [runs, output, url])
}
