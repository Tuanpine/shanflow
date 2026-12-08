// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'

export function useListCursor(ids: readonly string[], start: string | null = null) {
  const [id, setId] = useState<string | null>(start)
  const held = id == null ? -1 : ids.indexOf(id)
  const index = held >= 0 ? held : ids.length ? 0 : -1
  const to = (i: number): void => {
    const next = ids[i]
    if (next !== undefined) setId(next)
  }
  return {
    index,
    select: setId,
    to,
    step: (dir: 1 | -1): void => {
      if (ids.length) to((index + dir + ids.length) % ids.length)
    }
  }
}
