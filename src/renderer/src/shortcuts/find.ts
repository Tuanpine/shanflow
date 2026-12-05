// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppState } from '../keymap'
import type { Bindings } from './router'
import { browserShownId } from '../store'
import { browserFindsHere } from '../components/browser/browserKeys'
import { findSteps, focusFindField, openFallbackFind, openFocusedFind } from './findTargets'

const MODAL_FIELD = 'input[type="search"], input[type="text"], input:not([type])'

function find(s: AppState): void {
  const el = document.activeElement
  const modal = el?.closest('[aria-modal="true"]')
  if (modal) return focusFindField(modal.querySelector<HTMLInputElement>(MODAL_FIELD))
  if (openFocusedFind() || el?.closest('.xterm')) return
  if (browserFindsHere(s)) return s.openBrowserFind(browserShownId(s, s.activeId!, s.browserFull)!)
  openFallbackFind()
}

export const findBindings: Bindings<AppState> = {
  find: { run: find },
  ...findSteps
}
