// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

const PIN_SLACK = 24

export function useAsideFollow(
  scrollRef: RefObject<HTMLDivElement | null>,
  asideId: string | undefined,
  askedAt: number | undefined
): () => void {
  const pinned = useRef(true)

  useLayoutEffect(() => {
    pinned.current = true
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [asideId, askedAt])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const follow = new MutationObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight
    })
    follow.observe(el, { childList: true, subtree: true, characterData: true })
    return () => follow.disconnect()
  }, [])

  return () => {
    const el = scrollRef.current
    if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < PIN_SLACK
  }
}
