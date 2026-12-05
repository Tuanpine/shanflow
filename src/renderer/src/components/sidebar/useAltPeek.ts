// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { watchStillHold } from '../../shortcuts/hold'

export function useAltPeek(): void {
  useEffect(
    () => watchStillHold('Alt', (held) => document.body.classList.toggle('alt-held', held), { keepOnScroll: true }),
    []
  )
}
