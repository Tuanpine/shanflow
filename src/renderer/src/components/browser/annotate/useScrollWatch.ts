// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../state/bound'

const api = window.api

export function useScrollWatch(pageId: string, on: boolean): void {
  useEffect(() => {
    if (!on) return
    api.browserWatchScroll(pageId, true).catch(() => {})
    api
      .browserPageScroll(pageId)
      .then((scroll) => scroll && useStore.getState().setPageScroll(pageId, scroll))
      .catch(() => {})
    return () => {
      api.browserWatchScroll(pageId, false).catch(() => {})
    }
  }, [pageId, on])
}
