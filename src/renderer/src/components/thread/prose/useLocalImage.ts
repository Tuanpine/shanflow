// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'

export function useLocalImage(path: string | undefined): string | null | undefined {
  const [got, setGot] = useState<{ path: string; url: string | null }>()
  useEffect(() => {
    if (!path) return
    let live = true
    void window.api.readImageFile(path).then((url) => live && setGot({ path, url }))
    return () => {
      live = false
    }
  }, [path])
  return path && got?.path === path ? got.url : undefined
}
