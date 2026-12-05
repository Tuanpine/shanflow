// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { sanitizeSvg } from './sanitize'
import { trace } from '../components/lib/trace'
import { Plus, Minus } from '../components/icons'
import { docZoom } from '../fontScale'

const log = trace('fileviewer')

const MMD_MIN = 0.5
const MMD_MAX = 4
const MMD_STEP = 1.25
const PILL_MS = 900

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null
function loadMermaid(): Promise<typeof import('mermaid').default> {
  if (!mermaidPromise) mermaidPromise = import('mermaid').then((m) => m.default)
  return mermaidPromise
}

let idSeq = 0

export interface MermaidSvg {
  svg: string | null
  error: boolean
}

export function useMermaidSvg(chart: string): MermaidSvg {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const idRef = useRef(`fv-mmd-${++idSeq}`)

  useEffect(() => {
    let cancelled = false
    setSvg(null)
    setError(false)
    loadMermaid()
      .then((mermaid) => {
        const dark = document.documentElement.dataset.theme === 'dark'
        mermaid.initialize({
          startOnLoad: false,
          theme: dark ? 'dark' : 'default',
          securityLevel: 'strict',
          htmlLabels: false,
          flowchart: { htmlLabels: false }
        })
        return mermaid.render(idRef.current, chart)
      })
      .then(({ svg }) => {
        if (!cancelled) setSvg(sanitizeSvg(svg))
      })
      .catch((err) => {
        log.error('mermaid-parse', { err: String(err) })
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [chart])

  return { svg, error }
}

export interface MermaidZoom {
  zoomed: boolean
  style: CSSProperties | undefined
  control: React.JSX.Element
  pill: React.JSX.Element
}

const ResetGlyph = (): React.JSX.Element => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
)

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return null
}

export function useMermaidZoom(
  panRef: RefObject<HTMLDivElement | null>,
  scaleRef: RefObject<HTMLDivElement | null>
): MermaidZoom {
  const [zoom, setZoom] = useState(1)
  const [pillOn, setPillOn] = useState(false)
  const pillTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(pillTimer.current), [])

  const zoomTo = (next: number, at?: { x: number; y: number }): void => {
    const pan = panRef.current
    const el = scaleRef.current
    if (!pan || !el) return
    const z = Math.min(MMD_MAX, Math.max(MMD_MIN, next))
    const r = el.getBoundingClientRect()
    const b = pan.getBoundingClientRect()
    const p = at ?? { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    flushSync(() => {
      setZoom(z)
      setPillOn(true)
    })
    const n = el.getBoundingClientRect()
    const dz = docZoom()
    pan.scrollLeft += (n.left + ((p.x - r.left) / (r.width || 1)) * n.width - p.x) / dz
    const v = scrollParent(pan)
    if (v) v.scrollTop += (n.top + ((p.y - r.top) / (r.height || 1)) * n.height - p.y) / dz
    clearTimeout(pillTimer.current)
    pillTimer.current = setTimeout(() => setPillOn(false), PILL_MS)
  }

  useLayoutEffect(() => {
    const pan = panRef.current
    if (!pan) return
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoomTo(zoom * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY })
    }
    pan.addEventListener('wheel', onWheel, { passive: false })
    return () => pan.removeEventListener('wheel', onWheel)
  })

  const control = (
    <div className="mmd-zoom" role="group" aria-label="Diagram zoom">
      <button
        type="button"
        disabled={zoom <= MMD_MIN}
        data-tip="Zoom out"
        aria-label="Zoom out"
        onClick={() => zoomTo(zoom / MMD_STEP)}
      >
        <Minus />
      </button>
      <button
        type="button"
        disabled={zoom === 1}
        data-tip="Reset zoom"
        aria-label="Reset zoom"
        onClick={() => zoomTo(1)}
      >
        <ResetGlyph />
      </button>
      <button
        type="button"
        disabled={zoom >= MMD_MAX}
        data-tip="Zoom in"
        aria-label="Zoom in"
        onClick={() => zoomTo(zoom * MMD_STEP)}
      >
        <Plus />
      </button>
    </div>
  )
  const pill = (
    <div className="mmd-pill-row">
      <div className={pillOn ? 'fv-zoom-pill on' : 'fv-zoom-pill'} role="status" aria-live="polite">
        {Math.round(zoom * 100)}%
      </div>
    </div>
  )
  return {
    zoomed: zoom !== 1,
    style: zoom === 1 ? undefined : { zoom, width: `${zoom * 100}%` },
    control,
    pill
  }
}

export function Mermaid({ chart }: { chart: string }): React.JSX.Element {
  const { svg, error } = useMermaidSvg(chart)
  const panRef = useRef<HTMLDivElement>(null)
  const scaleRef = useRef<HTMLDivElement>(null)
  const mz = useMermaidZoom(panRef, scaleRef)

  if (error) return <code className="fv-mermaid-err">{chart}</code>
  if (svg == null) return <div className="fv-mermaid" aria-busy="true" />
  return (
    <div className="mmd-frame">
      {mz.pill}
      <div ref={panRef} className={mz.zoomed ? 'fv-mermaid mmd-pan' : 'fv-mermaid'}>
        <div
          ref={scaleRef}
          className="mmd-scale"
          style={mz.style}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>
      {mz.control}
    </div>
  )
}
