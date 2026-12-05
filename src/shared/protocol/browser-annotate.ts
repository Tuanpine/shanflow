// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserImage } from './browser'
import type { BaseEvent } from './domain'
import type { PromptImage } from './session-options'

export interface BrowserBox {
  x: number
  y: number
  width: number
  height: number
}

export interface BrowserScroll {
  x: number
  y: number
}

export interface BrowserElementComponent {
  framework: 'react' | 'vue' | 'svelte' | 'angular'
  name: string
  file?: string
  owners?: string[]
}

export interface BrowserElementDetail {
  id?: string
  classes: string[]
  attributes: Record<string, string>
  path?: string
  styles: Record<string, string>
  html?: string
  siblings?: string
  component?: BrowserElementComponent
}

export interface PageElement {
  role: string
  tag: string
  name: string
  text: string
  detail?: BrowserElementDetail
}

export interface BrowserAnnotTarget {
  role: string
  tag: string
  name: string
  text: string
  node: number
  box: BrowserBox
  scroll: BrowserScroll
  detail?: BrowserElementDetail
}

export interface BrowserWheel {
  x: number
  y: number
  dx: number
  dy: number
}

export interface BrowserBoxes {
  boxes: (BrowserBox | null)[]
  scroll: BrowserScroll
}

export interface BrowserAnnotateApi {
  browserAnnotate(pageId: string, on: boolean): Promise<{ identity: boolean } | null>
  browserAnnotateProbe(pageId: string, x: number, y: number, detail?: boolean): Promise<BrowserAnnotTarget | null>
  browserAnnotateWheel(pageId: string, wheel: BrowserWheel): Promise<BrowserScroll | null>
  browserAnnotateBoxes(pageId: string, nodes: number[]): Promise<BrowserBoxes | null>
  browserPageScroll(pageId: string): Promise<BrowserScroll | null>
  browserWatchScroll(pageId: string, on: boolean): Promise<void>
}

export type BrowserAnnotateEvent = BaseEvent &
  (
    | { type: 'browser.spaceUp'; pageId: string }
    | { type: 'browser.scroll'; pageId: string; x: number; y: number }
    | { type: 'browser.annotateOff'; pageId: string }
  )

export type PageNoteKind = 'element' | 'area' | 'point'

export interface PageNote {
  n: number
  kind: PageNoteKind
  note: string
  url: string
  title: string
  element?: PageElement
  box: BrowserBox
  shot?: number
}

export interface PageNotesPart {
  notes: PageNote[]
  images: PromptImage[]
}

export interface PageMark {
  id: string
  sessionId: string
  pageId: string
  url: string
  title: string
  kind: PageNoteKind
  note: string
  box: BrowserBox
  element?: PageElement
  node?: number
  shotId: string
}

export interface MarkShot {
  id: string
  pageId: string
  url: string
  scroll: BrowserScroll
  zoom: number
  cssW: number
  cssH: number
  key: string
  lent: boolean
}

export interface BrowserMarksAct {
  kind: 'browser-marks'
  sessionId: string
  marks: PageMark[]
  shots: MarkShot[]
  captures: Array<BrowserImage | null>
}
