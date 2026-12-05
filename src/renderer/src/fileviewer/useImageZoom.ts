// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { fromDomEvent } from '@shared/shortcuts/chord'
import { commandFor, type Bindings } from '../shortcuts/router'
import { docZoom } from '../fontScale'

export const ZOOM_STEPS = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8]
const MIN = 0.1
const MAX = 8
const PILL_MS = 900

const none = { run: () => {} }
const ZOOM_KEYS: Bindings<unknown> = { zoomIn: none, zoomOut: none, zoomReset: none }

export interface ImageZoom {
  imgRef: RefObject<HTMLImageElement | null>
  size: { w: number; h: number } | null
  scale: number
  atFit: boolean
  fitsAtFull: boolean
  pill: boolean
  measure(): void
  zoomTo(scale: number, at?: { x: number; y: number }): void
  step(dir: 1 | -1): void
  toFit(): void
  toggle(): void
  key(e: React.KeyboardEvent | KeyboardEvent): boolean
}

interface Pic {
  key: string
  size: { w: number; h: number } | null
  fit: number
  scale: number | null
  pill: boolean
}

const fresh = (key: string): Pic => ({ key, size: null, fit: 1, scale: null, pill: false })

function fitOf(box: HTMLElement, img: HTMLImageElement, size: { w: number; h: number }): number {
  const pane = img.parentElement!
  const cs = getComputedStyle(pane)
  const cap = pane.querySelector<HTMLElement>('.fv-pic-cap')
  const px = (v: string): number => parseFloat(v) || 0
  const padX = px(cs.paddingLeft) + px(cs.paddingRight)
  const padY = px(cs.paddingTop) + px(cs.paddingBottom)
  const below = cap ? cap.offsetHeight + px(cs.rowGap) : 0
  return Math.max(0.01, Math.min(1, (box.clientWidth - padX) / size.w, (box.clientHeight - padY - below) / size.h))
}

export function useImageZoom(scrollRef: RefObject<HTMLElement | null>, key: string): ImageZoom {
  const imgRef = useRef<HTMLImageElement>(null)
  const [stored, setPic] = useState<Pic>(() => fresh(key))
  const pillTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pic = stored.key === key ? stored : fresh(key)
  const scale = pic.scale ?? pic.fit

  const measure = (): void => {
    const img = imgRef.current
    const box = scrollRef.current
    if (!img?.naturalWidth || !box) return
    const size = pic.size ?? { w: img.naturalWidth, h: img.naturalHeight }
    const fit = fitOf(box, img, size)
    if (pic.size && Math.abs(fit - pic.fit) < 0.0005) return
    setPic({ ...pic, size, fit })
  }

  const fadePill = (): void => {
    clearTimeout(pillTimer.current)
    pillTimer.current = setTimeout(() => setPic((p) => (p.pill ? { ...p, pill: false } : p)), PILL_MS)
  }
  useEffect(() => () => clearTimeout(pillTimer.current), [])

  useEffect(() => {
    const box = scrollRef.current
    if (!box || !pic.size) return
    const ro = new ResizeObserver(() => measure())
    ro.observe(box)
    return () => ro.disconnect()
  })

  const zoomTo = (next: number, at?: { x: number; y: number }): void => {
    const img = imgRef.current
    const box = scrollRef.current
    if (!img || !box || !pic.size) return
    const z = Math.min(MAX, Math.max(Math.min(MIN, pic.fit), next))
    const atFit = Math.abs(z - pic.fit) < 0.002
    const r = img.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const p = at ?? { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    flushSync(() => setPic({ ...pic, scale: atFit ? null : z, pill: true }))
    const n = img.getBoundingClientRect()
    const dz = docZoom()
    box.scrollLeft += (n.left + ((p.x - r.left) / (r.width || 1)) * n.width - p.x) / dz
    box.scrollTop += (n.top + ((p.y - r.top) / (r.height || 1)) * n.height - p.y) / dz
    fadePill()
  }

  const step = (dir: 1 | -1): void => {
    const s = scale
    const next = dir > 0 ? ZOOM_STEPS.find((x) => x > s + 0.001) ?? MAX : [...ZOOM_STEPS].reverse().find((x) => x < s - 0.001) ?? MIN
    zoomTo(next)
  }
  const toFit = (): void => zoomTo(pic.fit)
  const atFit = pic.scale === null

  return {
    imgRef,
    size: pic.size,
    scale,
    atFit,
    fitsAtFull: pic.fit >= 1,
    pill: pic.pill,
    measure,
    zoomTo,
    step,
    toFit,
    toggle: () => (atFit ? zoomTo(1) : toFit()),
    key: (e) => {
      if (!pic.size || e.defaultPrevented) return false
      const id = commandFor(ZOOM_KEYS, fromDomEvent(e))
      if (!id) return false
      e.preventDefault()
      if (id === 'zoomReset') toFit()
      else step(id === 'zoomIn' ? 1 : -1)
      return true
    }
  }
}
