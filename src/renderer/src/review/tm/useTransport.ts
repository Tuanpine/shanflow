// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useReducer, useRef } from 'react'
import {
  BASE_TICK_MS,
  initialTransport,
  transportReducer,
  type TransportAction,
  type TransportState
} from './transport'

export type { TransportAction, TransportSpeed, TransportState } from './transport'
export { initialTransport, transportKeyAction, transportReducer } from './transport'

export interface Transport {
  state: TransportState
  dispatch: (a: TransportAction) => void
}

export function useTransport(count: number): Transport {
  const countRef = useRef(count)
  countRef.current = count
  const [state, dispatch] = useReducer(
    (s: TransportState, a: TransportAction) => transportReducer(s, a, countRef.current),
    count,
    initialTransport
  )

  const prevCount = useRef(count)
  useEffect(() => {
    if (count === prevCount.current) return
    prevCount.current = count
    dispatch({ type: 'countChanged' })
  }, [count])

  useEffect(() => {
    if (!state.playing) return
    const id = setInterval(() => dispatch({ type: 'tick' }), BASE_TICK_MS / state.speed)
    return () => clearInterval(id)
  }, [state.playing, state.speed])

  return { state, dispatch }
}
