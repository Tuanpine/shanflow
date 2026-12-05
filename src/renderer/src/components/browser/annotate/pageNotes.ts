// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserBox, PageNote, PageNotesPart, PromptImage } from '@shared/protocol'
import type { MarkShot, PageMark } from './marks'

const rounded = (b: BrowserBox): BrowserBox => ({
  x: Math.round(b.x),
  y: Math.round(b.y),
  width: Math.round(b.width),
  height: Math.round(b.height)
})

export function buildPageNotes(marks: readonly PageMark[], shots: readonly MarkShot[], images: ReadonlyArray<PromptImage | null>): PageNotesPart {
  const sent: PromptImage[] = []
  const index = new Map<string, number>()
  shots.forEach((shot, i) => {
    const image = images[i]
    if (!image) return
    sent.push(image)
    index.set(shot.id, sent.length)
  })
  const notes = marks.map((m, i): PageNote => {
    const shot = index.get(m.shotId)
    return {
      n: i + 1,
      kind: m.kind,
      note: m.note.trim(),
      url: m.url,
      title: m.title,
      ...(m.element ? { element: m.element } : {}),
      box: rounded(m.box),
      ...(shot === undefined ? {} : { shot })
    }
  })
  return { notes, images: sent }
}
