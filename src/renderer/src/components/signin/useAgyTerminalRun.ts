// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { AgyTerminalRun } from '@shared/protocol'
import { useStore } from '../../store'
import { disposeHost, type TermGrid } from '../dock/terminal/termHosts'

export type AgyTerm = { terminalId: string; grid: TermGrid } | 'manual' | null

export function useAgyTerminalRun(kind: AgyTerminalRun): [AgyTerm, (grid: TermGrid) => void] {
  const [term, setTerm] = useState<AgyTerm>(null)
  const asked = useRef(false)
  const live = useRef(true)
  const started = useRef<string | null>(null)

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      if (started.current !== null) end(started.current)
    }
  }, [])

  const run = (grid: TermGrid): void => {
    if (asked.current) return
    asked.current = true
    void window.api.startAgySignInTerminal(grid, kind, sheetProjectId()).then((res) => {
      if (!('terminalId' in res)) return setTerm('manual')
      if (!live.current) return end(res.terminalId)
      started.current = res.terminalId
      setTerm({ terminalId: res.terminalId, grid })
    })
  }
  return [term, run]
}

export function sheetProjectId(): string | undefined {
  const s = useStore.getState()
  return s.sessions.find((x) => x.id === s.activeId)?.projectId ?? s.selectedProjectId ?? undefined
}

function end(terminalId: string): void {
  void window.api.closeTerminal(terminalId)
  disposeHost(terminalId)
}
