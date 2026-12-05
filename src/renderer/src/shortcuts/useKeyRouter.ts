// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import { KeyRouter, type Bindings } from './router'

export function useKeyRouter<S>(bindings: Bindings<S>, state: S, escape?: (e: KeyboardEvent, s: S) => void): void {
  const ref = useRef(state)
  ref.current = state
  useEffect(() => new KeyRouter<S>({ bindings, state: () => ref.current, escape }).install(), [bindings, escape])
}
