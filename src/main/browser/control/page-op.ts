// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import type { Point } from '../../ports'
import type { InputDriver } from '../cdp/input-driver'
import type { Cdp } from '../cdp/lease'
import type { PageMemo } from '../cdp/page-memory'
import type { GuestHandle } from '../guest-driver'

export type EnterDoc = 'current' | 'leaving'

export interface PageOp {
  page: BrowserPage
  handle: GuestHandle
  cdp: Cdp
  memo: PageMemo
  input: InputDriver
  signal: AbortSignal
  platform: NodeJS.Platform
  visible(): boolean
  cursor(point: Point, press: boolean): Promise<void>
}
