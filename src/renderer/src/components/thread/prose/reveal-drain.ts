// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react'
import { SETTLE_LINGER_MS, SPAWN_MS } from './stream-spawn'

export type DrainReport = (id: string, draining: boolean) => void

const NO_REPORT: DrainReport = () => {}

export const RevealDrainContext = createContext<DrainReport>(NO_REPORT)
export const ItemDrainContext = createContext<DrainReport>(NO_REPORT)

const NONE: ReadonlySet<string> = new Set()

const POLL_MS = 60
interface NamedAnimation extends Animation {
  readonly animationName?: string
}
const sweeping = (): boolean =>
  typeof document.getAnimations === 'function' &&
  document
    .getAnimations()
    .some((a) => (a as NamedAnimation).animationName === 'tok-sweep' && a.playState === 'running')

export function useReportDrain(behind: boolean, key?: string): void {
  const report = useContext(RevealDrainContext)
  const reportItem = useContext(ItemDrainContext)
  const id = useId()
  const [tail, setTail] = useState(false)
  useEffect(() => {
    if (behind) {
      setTail(true)
      return
    }
    if (!tail) return
    let poll: ReturnType<typeof setInterval> | undefined
    const stop = (): void => {
      clearInterval(poll)
      setTail(false)
    }
    const start = setTimeout(() => {
      if (!sweeping()) return stop()
      poll = setInterval(() => {
        if (!sweeping()) stop()
      }, POLL_MS)
    }, SPAWN_MS)
    const cap = setTimeout(stop, SETTLE_LINGER_MS)
    return () => {
      clearTimeout(start)
      clearTimeout(cap)
      clearInterval(poll)
    }
  }, [behind, tail])
  const draining = behind || tail
  useEffect(() => {
    report(id, draining)
    return () => report(id, false)
  }, [id, draining, report])
  useEffect(() => {
    if (key === undefined) return
    reportItem(key, draining)
    return () => reportItem(key, false)
  }, [key, draining, reportItem])
}

export function useRevealDrain(): { draining: boolean; ids: ReadonlySet<string>; report: DrainReport } {
  const [ids, setIds] = useState(NONE)
  const report = useCallback<DrainReport>((id, draining) => {
    setIds((prev) => {
      if (draining === prev.has(id)) return prev
      const next = new Set(prev)
      if (draining) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  return { draining: ids.size > 0, ids, report }
}
