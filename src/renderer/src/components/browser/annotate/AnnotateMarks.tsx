// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage, BrowserScroll } from '@shared/protocol'
import { useStore } from '../state/bound'
import type { Rect, Size } from '../hostLayout'
import { heldTip } from '../heldTip'
import { docToSlot, viewOf, type PageView } from './geometry'
import type { MarkShot, PageMark } from './marks'

export interface PlacedMark {
  mark: PageMark
  n: number
  rect: Rect
}

const NO_MARKS: PageMark[] = []
const NO_SHOTS: MarkShot[] = []
const AT_TOP: BrowserScroll = { x: 0, y: 0 }

const sameFrame = (shot: MarkShot | undefined, now: PageView): boolean =>
  !!shot && shot.key === now.key && shot.zoom === now.zoom && Math.abs(shot.cssW - now.cssW) < 1

export function usePlacedMarks(page: BrowserPage, slot: Size | null): PlacedMark[] {
  const marks = useStore((s) => s.browserMarks[page.sessionId] ?? NO_MARKS)
  const shots = useStore((s) => s.browserShots[page.sessionId] ?? NO_SHOTS)
  const scroll = useStore((s) => s.browserScroll[page.id] ?? AT_TOP)
  const at = useStore((s) => s.browserMarkAt)
  if (!slot) return []
  const now = viewOf(page, slot)
  const shown = (m: PageMark): boolean => m.pageId === page.id && m.url === page.url && sameFrame(shots.find((sh) => sh.id === m.shotId), now)
  return marks.flatMap((mark, i) => (shown(mark) ? [{ mark, n: i + 1, rect: docToSlot(at[mark.id] ?? mark.box, scroll, slot, page) }] : []))
}

export function AnnotateMarks({ page, placed }: { page: BrowserPage; placed: readonly PlacedMark[] }): React.JSX.Element {
  const open = useStore((s) => s.browserNoteOpen)
  const held = useStore((s) => heldTip(s, page))
  const pin = (id: string): void => {
    const s = useStore.getState()
    if (held) return
    if (s.browserAnnot?.pageId !== page.id) void s.armAnnotate(page.id)
    s.openNote(id)
  }
  const onKey = (e: React.KeyboardEvent<HTMLElement>, id: string): void => {
    if ((e.key !== 'Delete' && e.key !== 'Backspace') || held || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    e.currentTarget.closest<HTMLElement>('.an-layer')?.focus()
    useStore.getState().removeMark(id)
  }
  return (
    <>
      {placed.map(({ mark, n, rect }) => (
        <div key={mark.id}>
          <div
            className={`an-box${mark.kind === 'element' ? '' : ' area'}`}
            style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
          />
          <button
            className={`an-pin${open === mark.id ? ' cur' : ''}`}
            style={{ left: rect.x, top: rect.y }}
            data-tip={held ?? (mark.note || `Mark ${n}`)}
            aria-label={`Mark ${n}`}
            aria-disabled={held ? true : undefined}
            data-mark={mark.id}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => pin(mark.id)}
            onKeyDown={(e) => onKey(e, mark.id)}
          >
            {n}
          </button>
        </div>
      ))}
    </>
  )
}
