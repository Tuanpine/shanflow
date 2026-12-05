// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { isCmdOrCtrl, isComposing, keyLetter } from '../../lib/keyboard'
import { browserHost, useStore } from '../state/bound'

const api = window.api

const FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])'

const notOurs = (t: EventTarget | null): boolean =>
  browserHost().overlayAbove() ||
  (t instanceof HTMLElement && (!!t.closest(FIELD) || (t !== document.body && !t.closest('.brw'))))

const inBrowser = (t: EventTarget | null): boolean => t instanceof HTMLElement && !!t.closest('.brw')

export function useAnnotateKeys(pageId: string, armed: boolean, layer: React.RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (!armed) return
    const claim = (e: KeyboardEvent): void => {
      e.preventDefault()
      e.stopPropagation()
    }
    const down = (e: KeyboardEvent): void => {
      const s = useStore.getState()
      if (e.defaultPrevented || isComposing(e) || s.browserNoteOpen || notOurs(e.target)) return
      if (e.code === 'Space') {
        if (!inBrowser(e.target)) return
        claim(e)
        if (!e.repeat) s.setSpacing(true)
      } else if (keyLetter(e) === 'z' && isCmdOrCtrl(e) && !e.shiftKey) {
        claim(e)
        s.undoMark(pageId)
      } else if (e.key === 'Escape') {
        claim(e)
        s.disarmAnnotate()
      }
    }
    const up = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || !useStore.getState().browserAnnot?.spacing) return
      claim(e)
      useStore.getState().setSpacing(false)
      layer.current?.focus()
      api
        .browserPageScroll(pageId)
        .then((scroll) => scroll && useStore.getState().setPageScroll(pageId, scroll))
        .catch(() => {})
    }
    const blur = (): void => {
      setTimeout(() => {
        if (document.activeElement?.tagName !== 'WEBVIEW') useStore.getState().setSpacing(false)
      })
    }
    document.addEventListener('keydown', down)
    document.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('keydown', down)
      document.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [pageId, armed, layer])
}
