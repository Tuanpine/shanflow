// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { MouseEvent } from 'react'

export function selectSplitSide(e: MouseEvent<HTMLElement>): void {
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const onLeft = e.clientX < rect.left + rect.width / 2
  el.classList.toggle('sel-l', onLeft)
  el.classList.toggle('sel-r', !onLeft)
}
