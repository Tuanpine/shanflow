// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_VIEWPORTS, type BrowserPage, type BrowserViewport, type BrowserViewportPreset } from '@shared/protocol'
import { useLayoutEffect, useRef } from 'react'
import { useStore } from './state/bound'
import { heldTip } from './heldTip'
import { fitBox, type Size } from './hostLayout'
import { FactDot } from '../lib/FactDot'

const PRESETS = Object.keys(BROWSER_VIEWPORTS) as BrowserViewportPreset[]

export function SizeChip({ page, viewport, slot }: { page: BrowserPage; viewport: BrowserViewport; slot: Size | null }): React.JSX.Element {
  const setViewport = useStore((s) => s.setBrowserViewport)
  const held = useStore((s) => heldTip(s, page))
  const pct = slot ? Math.round(fitBox({ x: 0, y: 0, ...slot }, viewport, page.zoom).scale * 100) : 100
  const label = sizeLabel(viewport)
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const chip = ref.current!
    const size = chip.firstElementChild!
    const fit = (): void => {
      chip.classList.remove('tight')
      chip.classList.toggle('tight', size.scrollWidth > size.clientWidth)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(chip.parentElement!)
    return () => observer.disconnect()
  }, [label, pct])
  return (
    <span className="bw-chip" ref={ref}>
      <span className="wh">{label}</span>
      {pct < 100 && (
        <span className="pct">
          <FactDot />
          {pct}%
        </span>
      )}
      <button
        data-tip={held ?? 'Reset size'}
        aria-label="Back to the panel's width"
        aria-disabled={held ? true : undefined}
        onClick={(e) => {
          e.stopPropagation()
          if (!held) setViewport(page.id, null)
        }}
      >
        <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12" /></svg>
      </button>
    </span>
  )
}

export function presetOf(v: BrowserViewport): BrowserViewportPreset | undefined {
  const same = (preset: BrowserViewportPreset): boolean =>
    BROWSER_VIEWPORTS[preset].width === v.width && BROWSER_VIEWPORTS[preset].height === v.height
  return v.preset ?? PRESETS.find(same)
}

export function sizeLabel(v: { width: number; height?: number }): string {
  return v.height === undefined ? `${v.width} wide` : `${v.width} × ${v.height}`
}
