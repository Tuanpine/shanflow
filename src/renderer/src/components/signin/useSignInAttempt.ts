// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import type { UsageDimValue } from '@shared/protocol'
import { usage } from '../../usage'

type Way = UsageDimValue<'way'>
export type SignInResult = UsageDimValue<'result'>

export interface SignInAttempt {
  start(way: Way): void
  end(result: SignInResult): void
}

export function useSignInAttempt(signedIn: () => boolean): SignInAttempt {
  const open = useRef<Way | null>(null)
  const end = (result: SignInResult): void => {
    const way = open.current
    if (way === null) return
    open.current = null
    usage.count('signIn.ended', { way, result })
  }
  useEffect(() => () => end(signedIn() ? 'ok' : 'cancelled'), [])
  return {
    start: (way) => {
      end('cancelled')
      usage.count('signIn.started', { way })
      open.current = way
    },
    end
  }
}
