// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserEvent } from '@shared/protocol'
import type { BrowserAnnotateSlice } from './annotate'
import type { BrowserMenuSlice } from './menu'
import type { BrowserPagesSlice } from './pages'

export type BrowserOwn = BrowserPagesSlice & BrowserMenuSlice & BrowserAnnotateSlice

export type BrowserSet = (patch: Partial<BrowserOwn> | ((s: BrowserOwn) => Partial<BrowserOwn>)) => void
export type BrowserGet = () => BrowserOwn
export type BrowserSlice<T> = (set: BrowserSet, get: BrowserGet) => T

export type BrowserEventOf<K extends BrowserEvent['type']> = Extract<BrowserEvent, { type: K }>
export type BrowserHandlers<K extends BrowserEvent['type']> = {
  [T in K]: (set: BrowserSet, get: BrowserGet, e: BrowserEventOf<T>) => void
}
