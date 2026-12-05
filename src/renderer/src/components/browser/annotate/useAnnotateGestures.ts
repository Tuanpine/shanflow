// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { BrowserAnnotTarget, BrowserBox, BrowserPage, BrowserScroll } from '@shared/protocol'
import { useStore } from '../state/bound'
import { docZoom } from '../../../fontScale'
import type { Point } from '../cursorMotion'
import type { Size } from '../hostLayout'
import { DRAG_PX, isArea, pagePoint, pageScale, pointBox, spanBox, toDoc, viewOf } from './geometry'
import { HoverProbe } from './hoverProbe'
import type { PlacedMark } from './AnnotateMarks'

const api = window.api
const LINE_PX = 16
const AT_TOP: BrowserScroll = { x: 0, y: 0 }
const REREAD_MS = 400

type Layer = React.PointerEvent<HTMLElement> | React.WheelEvent<HTMLElement>

interface Drag {
  from: Point
  to: Point
  moved: boolean
}

export interface Gestures {
  hover: BrowserAnnotTarget | null
  drag: BrowserBox | null
  onPointerDown(e: React.PointerEvent<HTMLElement>): void
  onPointerMove(e: React.PointerEvent<HTMLElement>): void
  onPointerUp(e: React.PointerEvent<HTMLElement>): void
  onPointerLeave(): void
  onWheel(e: React.WheelEvent<HTMLElement>): void
}

export function useAnnotateGestures(page: BrowserPage, slot: Size | null, placed: readonly PlacedMark[]): Gestures {
  const [hover, setHover] = useState<BrowserAnnotTarget | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [probe] = useState(() => new HoverProbe((p) => api.browserAnnotateProbe(page.id, p.x, p.y).catch(() => null), showHover))
  function showHover(t: BrowserAnnotTarget | null): void {
    if (t) useStore.getState().setPageScroll(page.id, t.scroll)
    setHover((was) => (sameTarget(was, t) ? was : t))
  }
  const hoverAt = (p: Point): void => {
    resting.current = p
    const s = useStore.getState()
    if (!s.browserNoteOpen && s.browserAnnot?.identity) probe.move(p)
  }
  const resting = useRereads((p) => {
    hoverAt(p)
    void reboxMarks(live.current)
  })
  const wheel = useRef({ dx: 0, dy: 0, at: { x: 0, y: 0 }, busy: false })
  const live = useRef({ page, slot, placed })
  live.current = { page, slot, placed }
  useEffect(() => () => probe.cancel(), [probe])
  const stopHover = (): void => {
    resting.current = null
    probe.cancel()
    setHover(null)
  }
  useNewFrame(page, slot, stopHover)
  const toPage = (e: Layer): Point | null => {
    if (!slot) return null
    const r = e.currentTarget.getBoundingClientRect()
    const z = docZoom()
    return pagePoint({ x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }, slot, page)
  }
  const flushWheel = async (): Promise<void> => {
    const w = wheel.current
    w.busy = true
    while (w.dx !== 0 || w.dy !== 0) {
      const sent = { ...w.at, dx: w.dx, dy: w.dy }
      w.dx = 0
      w.dy = 0
      const scroll = await api.browserAnnotateWheel(live.current.page.id, sent).catch(() => null)
      if (scroll) useStore.getState().setPageScroll(live.current.page.id, scroll)
    }
    w.busy = false
    hoverAt(w.at)
    void reboxMarks(live.current)
  }
  return {
    hover,
    drag: drag?.moved ? spanBox(drag.from, drag.to) : null,
    onPointerDown: (e) => {
      const s = useStore.getState()
      if (e.button !== 0) return
      if (s.browserNoteOpen) return s.openNote(null)
      const p = toPage(e)
      if (!p) return
      e.currentTarget.setPointerCapture?.(e.pointerId)
      setDrag({ from: p, to: p, moved: false })
    },
    onPointerMove: (e) => {
      const p = toPage(e)
      if (!p) return drag ? undefined : stopHover()
      if (drag) {
        const moved = drag.moved || Math.hypot(p.x - drag.from.x, p.y - drag.from.y) > DRAG_PX
        if (moved && !drag.moved) stopHover()
        return setDrag({ ...drag, to: p, moved })
      }
      hoverAt(p)
    },
    onPointerUp: () => {
      const d = drag
      setDrag(null)
      if (!d) return
      stopHover()
      const box = spanBox(d.from, d.to)
      void (d.moved && isArea(box) ? mark(live.current, 'area', box) : click(live.current, d.from))
    },
    onPointerLeave: () => {
      if (!drag) stopHover()
    },
    onWheel: (e) => {
      const p = toPage(e)
      if (!slot || !p) return
      const k = (e.deltaMode === 1 ? LINE_PX : 1) / (docZoom() * pageScale(slot, page))
      const w = wheel.current
      w.dx += e.deltaX * k
      w.dy += e.deltaY * k
      w.at = p
      if (!w.busy) void flushWheel()
    }
  }
}

function useNewFrame(page: BrowserPage, slot: Size | null, stop: () => void): void {
  const frame = `${page.zoom} ${page.viewport?.width}x${page.viewport?.height} ${slot?.width}x${slot?.height}`
  const latest = useRef(stop)
  latest.current = stop
  useEffect(() => latest.current(), [frame])
}

function useRereads(read: (p: Point) => void): React.RefObject<Point | null> {
  const resting = useRef<Point | null>(null)
  const latest = useRef(read)
  latest.current = read
  useEffect(() => {
    const timer = setInterval(() => resting.current && latest.current(resting.current), REREAD_MS)
    return () => clearInterval(timer)
  }, [])
  return resting
}

const sameBox = (a: BrowserBox, b: BrowserBox): boolean => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

function sameTarget(a: BrowserAnnotTarget | null, b: BrowserAnnotTarget | null): boolean {
  if (!a || !b) return a === b
  return a.node === b.node && a.name === b.name && sameBox(a.box, b.box) && a.scroll.x === b.scroll.x && a.scroll.y === b.scroll.y
}

interface Live {
  page: BrowserPage
  slot: Size | null
  placed: readonly PlacedMark[]
}

async function reboxMarks(at: Live): Promise<void> {
  const marks = at.placed.flatMap(({ mark }) => (mark.node === undefined ? [] : [{ id: mark.id, node: mark.node }]))
  if (marks.length === 0) return
  const read = await api.browserAnnotateBoxes(at.page.id, marks.map((m) => m.node)).catch(() => null)
  if (!read) return
  const boxes: Record<string, BrowserBox> = {}
  read.boxes.forEach((box, i) => {
    if (box) boxes[marks[i]!.id] = toDoc(box, read.scroll)
  })
  useStore.getState().setMarkBoxes(boxes)
}

async function scrollNow(pageId: string): Promise<BrowserScroll> {
  const read = await api.browserPageScroll(pageId).catch(() => null)
  const s = useStore.getState()
  if (read) s.setPageScroll(pageId, read)
  return read ?? s.browserScroll[pageId] ?? AT_TOP
}

async function mark(at: Live, kind: 'area' | 'point', box: BrowserBox): Promise<void> {
  if (!at.slot) return
  const scroll = await scrollNow(at.page.id)
  useStore.getState().addMark({ pageId: at.page.id, kind, box, scroll, view: viewOf(at.page, at.slot) })
}

async function click(at: Live, p: Point): Promise<void> {
  const s = useStore.getState()
  const target = s.browserAnnot?.identity ? await api.browserAnnotateProbe(at.page.id, p.x, p.y, true).catch(() => null) : null
  if (!target) return mark(at, 'point', pointBox(p))
  const had = at.placed.find((m) => m.mark.node === target.node)
  if (had) return s.openNote(had.mark.id)
  if (!at.slot) return
  const { role, tag, name, text, node, box, scroll, detail } = target
  s.setPageScroll(at.page.id, scroll)
  const element = { role, tag, name, text, ...(detail ? { detail } : {}) }
  s.addMark({ pageId: at.page.id, kind: 'element', box, scroll, element, node, view: viewOf(at.page, at.slot) })
}
