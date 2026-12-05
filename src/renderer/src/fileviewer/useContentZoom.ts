// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { isCmdOrCtrl } from '../components/lib/keyboard'

const ZOOM_MIN = 0.5
const ZOOM_MAX = 4
const clampZoom = (z: number): number => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z))

export const isActualSize = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; code: string }): boolean =>
  isCmdOrCtrl(e) && !e.shiftKey && !e.altKey && (e.code === 'Digit0' || e.code === 'Numpad0')

export interface ContentZoom {
  zoom: number
  reset: () => void
  step: (dir: 1 | -1) => void
  style: CSSProperties | undefined
}

export function useContentZoom(
  scrollRef: React.RefObject<HTMLElement | null>,
  resetKey?: string,
  enabled = true
): ContentZoom {
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    const el = scrollRef.current
    if (!el || !enabled) return
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      setZoom((z) => clampZoom(z * Math.exp(-e.deltaY / 120)))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [scrollRef, enabled])

  useEffect(() => setZoom(1), [resetKey, enabled])

  const reset = useCallback(() => setZoom(1), [])
  const step = useCallback((dir: 1 | -1) => setZoom((z) => clampZoom(z * 1.1 ** dir)), [])
  const style = zoom === 1
    ? undefined
    : { display: 'flex' as const, flexDirection: 'column' as const, minHeight: '100%', zoom }
  return { zoom, reset, step, style }
}
