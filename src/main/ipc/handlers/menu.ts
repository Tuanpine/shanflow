// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WebContents } from 'electron'
import { popupAppMenu } from '../../menu/popup-menu'
import type { HandlersFor } from '../handler-context'

export function menuHandlers(): HandlersFor<'popupAppMenu'> {
  return {
    popupAppMenu: (at?: { x: number; y: number }, sender?: WebContents) => popupAppMenu(at, sender)
  }
}
