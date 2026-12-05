// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { docZoom } from '../../fontScale'
import type { ComposerBlock } from '../../store/types'

const DELAY_MS = 150
const WIDTH = 184
const QUOTE_MAX = 340
const GAP = 6
const EDGE = 8

type Glance =
  | { kind: 'image'; src: string; width?: number | undefined; height?: number | undefined }
  | { kind: 'quote'; text: string }

type Tip = Glance & { left: number; bottom: number }

function glanceOf(b: ComposerBlock | undefined): Glance | null {
  if (b?.kind === 'quote') return { kind: 'quote', text: b.text }
  const m = b?.media
  if (!m?.data || !m.mediaType.startsWith('image/')) return null
  return { kind: 'image', src: `data:${m.mediaType};base64,${m.data}`, width: m.width, height: m.height }
}

const tokenOf = (e: MouseEvent): HTMLElement | null => {
  const tok = (e.target as Element).closest?.('.ctext .iref')
  return tok instanceof HTMLElement ? tok : null
}

export function useRefTip(find: (id: string) => ComposerBlock | undefined, peeking = false) {
  const [tip, setTip] = useState<Tip | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const hide = (): void => {
    clearTimeout(timer.current)
    setTip(null)
  }

  useEffect(() => {
    window.addEventListener('keydown', hide)
    window.addEventListener('pointerdown', hide, true)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('keydown', hide)
      window.removeEventListener('pointerdown', hide, true)
    }
  }, [])

  const onMouseOver = (e: MouseEvent): void => {
    const tok = tokenOf(e)
    const glance = tok && !peeking ? glanceOf(find(tok.dataset.refId ?? '')) : null
    if (!tok || !glance) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const z = docZoom()
      const r = tok.getBoundingClientRect()
      const w = glance.kind === 'quote' ? QUOTE_MAX : WIDTH
      setTip({
        ...glance,
        left: Math.max(EDGE, Math.min(r.left / z, window.innerWidth / z - w - EDGE)),
        bottom: window.innerHeight / z - r.top / z + GAP
      })
    }, DELAY_MS)
  }
  const onMouseOut = (e: MouseEvent): void => {
    const tok = tokenOf(e)
    if (tok && !tok.contains(e.relatedTarget as Node | null)) hide()
  }
  return { tip: peeking ? null : tip, onMouseOver, onMouseOut }
}

export function RefTip({ tip }: { tip: Tip }) {
  const at = { left: tip.left, bottom: tip.bottom }
  return createPortal(
    tip.kind === 'quote' ? (
      <div className="ref-tip quote" aria-hidden="true" style={at}>
        <blockquote className="pc-quote">
          <span className="q-text">{tip.text}</span>
        </blockquote>
      </div>
    ) : (
      <div className="ref-tip" aria-hidden="true" style={{ ...at, width: WIDTH }}>
        <img src={tip.src} width={tip.width} height={tip.height} alt="" />
      </div>
    ),
    document.body
  )
}
