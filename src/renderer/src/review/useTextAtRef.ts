// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'

export function useTextAtRef(sessionId: string | null, ref: string | undefined, path: string | undefined): string | null | undefined {
  const [got, setGot] = useState<{ key: string; text: string | null } | null>(null)
  const key = sessionId && ref && path ? `${sessionId}\0${ref}\0${path}` : null
  useEffect(() => {
    if (!sessionId || !ref || !path) return
    let live = true
    const done = (text: string | null): void => {
      if (live) setGot({ key: `${sessionId}\0${ref}\0${path}`, text })
    }
    window.api.readFileAtRef(sessionId, ref, path).then(done, () => done(null))
    return () => {
      live = false
    }
  }, [sessionId, ref, path])
  return key != null && got?.key === key ? got.text : undefined
}
