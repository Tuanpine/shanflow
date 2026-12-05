// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserBox, BrowserImage, BrowserMarksAct, BrowserPage, BrowserScroll, PageNoteKind, PageNotesPart, PromptImage } from '@shared/protocol'
import type { MarkShot, PageMark } from '../annotate/marks'
import type { PageView } from '../annotate/geometry'
import { captureOf, forgetCapture, putCapture, sameView, settledCapture, startCapture, takenCapture } from '../annotate/shots'
import { composeShot } from '../annotate/compose'
import { buildPageNotes } from '../annotate/pageNotes'
import type { BrowserGet, BrowserHandlers, BrowserOwn, BrowserSet, BrowserSlice } from './kit'

const api = window.api

export interface BrowserAnnot {
  sessionId: string
  pageId: string
  identity: boolean
  spacing: boolean
}

export interface NewMark {
  pageId: string
  kind: PageNoteKind
  box: BrowserBox
  scroll: BrowserScroll
  element?: PageMark['element']
  node?: number
  view: PageView
}

export interface BrowserAnnotateSlice {
  browserAnnot: BrowserAnnot | null
  browserMarks: Record<string, PageMark[]>
  browserShots: Record<string, MarkShot[]>
  browserNoteOpen: string | null
  browserScroll: Record<string, BrowserScroll>
  browserMarkAt: Record<string, BrowserBox>

  armAnnotate(pageId: string): Promise<void>
  disarmAnnotate(): void
  addMark(mark: NewMark): void
  removeMark(id: string): void
  undoMark(pageId: string): void
  setMarkNote(id: string, note: string): void
  openNote(id: string | null): void
  clearMarks(sessionId: string): void
  takePageNotes(sessionId: string): Promise<PageNotesPart | undefined>
  restorePageNotes(part: PageNotesPart | undefined): void
  pickMarks(sessionId: string): PickedMarks | undefined
  receivePageNotes(marks: Omit<BrowserMarksAct, 'kind'>): void
  setSpacing(on: boolean): void
  setPageScroll(pageId: string, scroll: BrowserScroll): void
  setMarkBoxes(at: Record<string, BrowserBox>): void
}

export const createBrowserAnnotateSlice: BrowserSlice<BrowserAnnotateSlice> = (set, get) => ({
  browserAnnot: null,
  browserMarks: {},
  browserShots: {},
  browserNoteOpen: null,
  browserScroll: {},
  browserMarkAt: {},

  armAnnotate: (pageId) => arm(set, get, pageId),
  disarmAnnotate: () => {
    const was = get().browserAnnot
    if (!was) return
    set({ browserAnnot: null, browserNoteOpen: null })
    api.browserAnnotate(was.pageId, false).catch(() => {})
  },
  addMark: (mark) => set((s) => withMark(s, mark)),
  removeMark: (id) => set((s) => withoutMarks(s, (m) => m.id === id)),
  undoMark: (pageId) => {
    const url = pageOf(get(), pageId)?.url
    const last = Object.values(get().browserMarks)
      .flat()
      .filter((m) => m.pageId === pageId && m.url === url)
      .at(-1)
    if (last) get().removeMark(last.id)
  },
  setMarkNote: (id, note) =>
    set((s) => ({ browserMarks: mapMarks(s.browserMarks, (m) => (m.id === id ? { ...m, note } : m)) })),
  openNote: (id) => set({ browserNoteOpen: id }),
  clearMarks: (sessionId) => set((s) => withoutMarks(s, (m) => m.sessionId === sessionId)),
  takePageNotes: (sessionId) => take(set, get, sessionId),
  restorePageNotes: (part) => {
    const was = part && taken.get(part)
    if (was) set((s) => withTaken(s, was))
  },
  pickMarks: (sessionId) => {
    const marks = get().browserMarks[sessionId] ?? []
    if (marks.length === 0) return undefined
    const shots = (get().browserShots[sessionId] ?? []).filter((sh) => marks.some((m) => m.shotId === sh.id))
    const captures = shots.map((sh) => captureOf(sh.id))
    const taken = shots.map((sh) => takenCapture(sh.id))
    set((s) => withoutMarks(s, (m) => m.sessionId === sessionId))
    return { marks, shots, captures, taken }
  },
  receivePageNotes: (marks) => set((s) => withTaken(s, marks)),
  setSpacing: (on) =>
    set((s) => {
      const a = s.browserAnnot
      if (!a) return {}
      return { browserAnnot: { ...a, spacing: on }, ...(on ? { browserShots: lendShots(s.browserShots, a) } : {}) }
    }),
  setPageScroll: (pageId, scroll) =>
    set((s) => {
      const was = s.browserScroll[pageId]
      return was?.x === scroll.x && was.y === scroll.y ? s : { browserScroll: { ...s.browserScroll, [pageId]: scroll } }
    }),
  setMarkBoxes: (at) =>
    set((s) => {
      const moved = Object.entries(at).some(([id, b]) => !sameBox(s.browserMarkAt[id], b))
      return moved ? { browserMarkAt: { ...s.browserMarkAt, ...at } } : s
    })
})

export const browserAnnotateEvents: BrowserHandlers<'browser.spaceUp' | 'browser.scroll' | 'browser.annotateOff'> = {
  'browser.spaceUp': (_set, get, e) => {
    if (get().browserAnnot?.pageId === e.pageId) get().setSpacing(false)
  },
  'browser.scroll': (_set, get, e) => get().setPageScroll(e.pageId, { x: e.x, y: e.y }),
  'browser.annotateOff': (set, get, e) => {
    if (get().browserAnnot?.pageId === e.pageId) set({ browserAnnot: null, browserNoteOpen: null })
  }
}

function pageOf(s: Pick<BrowserOwn, 'browserPages'>, pageId: string): BrowserPage | undefined {
  for (const pages of Object.values(s.browserPages)) {
    const page = pages.find((p) => p.id === pageId)
    if (page) return page
  }
  return undefined
}

async function arm(set: BrowserSet, get: BrowserGet, pageId: string): Promise<void> {
  const page = pageOf(get(), pageId)
  const was = get().browserAnnot
  if (!page || page.control === 'agent' || was?.pageId === pageId) return
  if (was) get().disarmAnnotate()
  get().closeBrowserFind()
  set({ browserAnnot: { sessionId: page.sessionId, pageId, identity: true, spacing: false }, browserNoteOpen: null })
  const armed = await api.browserAnnotate(pageId, true).catch(() => null)
  const now = get().browserAnnot
  if (now?.pageId !== pageId) return
  set({ browserAnnot: armed ? { ...now, identity: armed.identity } : null })
}

function withMark(s: BrowserOwn, mark: NewMark): Partial<BrowserOwn> {
  const page = pageOf(s, mark.pageId)
  if (!page) return {}
  const sessionId = page.sessionId
  const shots = s.browserShots[sessionId] ?? []
  const now = { pageId: page.id, url: page.url, scroll: mark.scroll, zoom: mark.view.zoom, key: mark.view.key, cssW: mark.view.cssW }
  const latest = shots.at(-1)
  const shot = latest && sameView(latest, now) ? latest : { id: crypto.randomUUID(), ...now, cssH: mark.view.cssH, lent: false }
  if (shot !== latest) startCapture(shot.id, page.id)
  const { box, scroll, kind, element, node } = mark
  const made: PageMark = {
    id: crypto.randomUUID(),
    sessionId,
    pageId: page.id,
    url: page.url,
    title: page.title,
    kind,
    note: '',
    box: { ...box, x: box.x + scroll.x, y: box.y + scroll.y },
    shotId: shot.id,
    ...(element ? { element } : {}),
    ...(node === undefined ? {} : { node })
  }
  return {
    browserMarks: { ...s.browserMarks, [sessionId]: [...(s.browserMarks[sessionId] ?? []), made] },
    browserShots: shot === latest ? s.browserShots : { ...s.browserShots, [sessionId]: [...shots, shot] },
    browserNoteOpen: made.id
  }
}

function mapMarks(marks: Record<string, PageMark[]>, fn: (m: PageMark) => PageMark): Record<string, PageMark[]> {
  return Object.fromEntries(Object.entries(marks).map(([sid, list]) => [sid, list.map(fn)]))
}

function withoutMarks(s: BrowserOwn, gone: (m: PageMark) => boolean): Partial<BrowserOwn> {
  const marks = Object.fromEntries(Object.entries(s.browserMarks).map(([sid, list]) => [sid, list.filter((m) => !gone(m))]))
  const used = new Set(Object.values(marks).flatMap((list) => list.map((m) => m.shotId)))
  const shots = Object.fromEntries(Object.entries(s.browserShots).map(([sid, list]) => [sid, list.filter((sh) => used.has(sh.id))]))
  for (const sh of Object.values(s.browserShots).flat()) if (!used.has(sh.id)) forgetCapture(sh.id)
  const open = s.browserNoteOpen
  const stays = open !== null && Object.values(marks).some((list) => list.some((m) => m.id === open))
  return { browserMarks: marks, browserShots: shots, browserNoteOpen: stays ? open : null }
}

function lendShots(shots: Record<string, MarkShot[]>, a: BrowserAnnot): Record<string, MarkShot[]> {
  const list = shots[a.sessionId]
  if (!list?.length) return shots
  return { ...shots, [a.sessionId]: list.map((sh) => (sh.pageId === a.pageId ? { ...sh, lent: true } : sh)) }
}

export interface PickedMarks {
  marks: PageMark[]
  shots: MarkShot[]
  captures: Array<Promise<BrowserImage | null>>
  taken: Array<BrowserImage | null>
}

interface Taken {
  sessionId: string
  marks: PageMark[]
  shots: MarkShot[]
  captures: Array<BrowserImage | null>
}
const taken = new WeakMap<PageNotesPart, Taken>()

function withTaken(s: BrowserOwn, was: Taken): Partial<BrowserOwn> {
  const { sessionId, marks, shots, captures } = was
  const have = new Set((s.browserMarks[sessionId] ?? []).map((m) => m.id))
  if (marks.some((m) => have.has(m.id))) return {}
  shots.forEach((sh, i) => putCapture(sh.id, captures[i]!))
  return {
    browserMarks: { ...s.browserMarks, [sessionId]: [...(s.browserMarks[sessionId] ?? []), ...marks] },
    browserShots: { ...s.browserShots, [sessionId]: [...(s.browserShots[sessionId] ?? []), ...shots.map((sh) => ({ ...sh, lent: true }))] }
  }
}

async function take(set: BrowserSet, get: BrowserGet, sessionId: string): Promise<PageNotesPart | undefined> {
  const marks = get().browserMarks[sessionId] ?? []
  if (marks.length === 0) return undefined
  if (get().browserAnnot?.sessionId === sessionId) get().disarmAnnotate()
  const shots = (get().browserShots[sessionId] ?? []).filter((sh) => marks.some((m) => m.shotId === sh.id))
  const captures = shots.map((sh) => settledCapture(sh, stillShows(get(), sh)))
  const ids = new Set(marks.map((m) => m.id))
  set((s) => withoutMarks(s, (m) => ids.has(m.id)))
  const raw = await Promise.all(captures)
  const images = await Promise.all(shots.map((sh, i) => drawn(sh, raw[i]!, marks)))
  const part = buildPageNotes(marks, shots, images)
  taken.set(part, { sessionId, marks, shots, captures: raw })
  return part
}

function stillShows(s: BrowserOwn, shot: MarkShot): boolean {
  const scroll = s.browserScroll[shot.pageId] ?? { x: 0, y: 0 }
  return !shot.lent && pageOf(s, shot.pageId)?.url === shot.url && Math.abs(scroll.x - shot.scroll.x) <= 1 && Math.abs(scroll.y - shot.scroll.y) <= 1
}

async function drawn(shot: MarkShot, image: BrowserImage | null, marks: readonly PageMark[]): Promise<PromptImage | null> {
  if (!image) return null
  const on = marks.flatMap((m, i) => (m.shotId === shot.id ? [{ n: i + 1, area: m.kind === 'area', box: m.box }] : []))
  return composeShot(image, shot, on).catch(() => ({ mediaType: 'image/jpeg', data: image.jpeg }))
}

const sameBox = (a: BrowserBox | undefined, b: BrowserBox): boolean =>
  !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
