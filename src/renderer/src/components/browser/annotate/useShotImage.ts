// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { captureOf } from './shots'

export function useShotImage(shotId: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    setUrl(null)
    if (shotId)
      void captureOf(shotId).then((image) => {
        if (live && image) setUrl(`data:image/jpeg;base64,${image.jpeg}`)
      })
    return () => {
      live = false
    }
  }, [shotId])
  return url
}
