// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import type { BrowserAnnotTarget, BrowserPage } from '@shared/protocol'
import { useStore } from '../state/bound'
import type { Rect, Size } from '../hostLayout'
import { AnnotateHint } from './AnnotateHint'
import { AnnotateMarks, usePlacedMarks, type PlacedMark } from './AnnotateMarks'
import { cardPlace, docToSlot, toDoc } from './geometry'
import { NoteCard } from './NoteCard'
import { TagLabel } from './TagLabel'
import { useAnnotateGestures } from './useAnnotateGestures'
import { useAnnotateKeys } from './useAnnotateKeys'
import { useScrollWatch } from './useScrollWatch'

const VIEWPORT = { x: 0, y: 0 }
const TAG_ROOM = 26

export function AnnotateLayer({ page, slot }: { page: BrowserPage; slot: Size | null }): React.JSX.Element | null {
  const annot = useStore((s) => (s.browserAnnot?.pageId === page.id ? s.browserAnnot : null))
  const placed = usePlacedMarks(page, slot)
  const ref = useRef<HTMLDivElement>(null)
  const armed = annot !== null
  useScrollWatch(page.id, armed || placed.length > 0)
  useAnnotateKeys(page.id, armed, ref)
  useEffect(() => {
    if (armed && !useStore.getState().browserNoteOpen) ref.current?.focus()
  }, [armed])
  useEffect(
    () => () => {
      if (useStore.getState().browserAnnot?.pageId === page.id) useStore.getState().disarmAnnotate()
    },
    [page.id]
  )
  useNoteFocusReturn(ref)
  if (!armed && placed.length === 0) return null
  const mode = armed ? ` on${annot.spacing ? ' spacing' : ''}` : ' kept'
  return (
    <div className={`an-layer${mode}`} ref={ref} tabIndex={-1} aria-label="Annotate">
      {armed && slot && <Armed page={page} slot={slot} placed={placed} />}
      <AnnotateMarks page={page} placed={placed} />
      {slot && <OpenNote placed={placed} slot={slot} />}
      {armed && (annot.spacing || placed.length === 0) && <AnnotateHint spacing={annot.spacing} identity={annot.identity} />}
    </div>
  )
}

function Armed(props: { page: BrowserPage; slot: Size; placed: readonly PlacedMark[] }): React.JSX.Element {
  const { page, slot, placed } = props
  const g = useAnnotateGestures(page, slot, placed)
  const spacing = useStore((s) => s.browserAnnot?.spacing === true)
  return (
    <div
      className="an-catch"
      onPointerDown={g.onPointerDown}
      onPointerMove={g.onPointerMove}
      onPointerUp={g.onPointerUp}
      onPointerLeave={g.onPointerLeave}
      onWheel={g.onWheel}
    >
      {g.hover && !g.drag && !spacing && <Hover target={g.hover} page={page} slot={slot} />}
      {g.drag && <Box className="an-drag" rect={docToSlot(g.drag, VIEWPORT, slot, page)} />}
    </div>
  )
}

function Box({ className, rect, children }: { className: string; rect: Rect; children?: React.ReactNode }): React.JSX.Element {
  return (
    <div className={className} style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}>
      {children}
    </div>
  )
}

function Hover({ target, page, slot }: { target: BrowserAnnotTarget; page: BrowserPage; slot: Size }): React.JSX.Element {
  const scroll = useStore((s) => s.browserScroll[page.id] ?? target.scroll)
  const rect = docToSlot(toDoc(target.box, target.scroll), scroll, slot, page)
  const mark = { kind: 'element' as const, element: target }
  return (
    <Box className="an-hover" rect={rect}>
      <span className={`an-tag${rect.y < TAG_ROOM ? ' below' : ''}`}>
        <TagLabel mark={mark} />
      </span>
    </Box>
  )
}

function useNoteFocusReturn(layer: React.RefObject<HTMLDivElement | null>): void {
  const open = useStore((s) => s.browserNoteOpen)
  const was = useRef(open)
  useEffect(() => {
    const prev = was.current
    was.current = open
    if (!prev || open || (document.activeElement && document.activeElement !== document.body)) return
    const pin = layer.current?.querySelector<HTMLElement>(`.an-pin[data-mark="${prev}"]`)
    ;(pin ?? layer.current)?.focus()
  }, [open, layer])
}

function OpenNote({ placed, slot }: { placed: readonly PlacedMark[]; slot: Size }): React.JSX.Element | null {
  const open = useStore((s) => s.browserNoteOpen)
  const at = placed.find((p) => p.mark.id === open)
  if (!at) return null
  return <NoteCard key={at.mark.id} mark={at.mark} n={at.n} at={cardPlace(at.rect, slot)} />
}
