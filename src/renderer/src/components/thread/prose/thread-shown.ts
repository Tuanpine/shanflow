// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'

const shown = new Set<string>()

export function useThreadShown(sessionId: string): void {
  useEffect(() => {
    shown.add(sessionId)
    return () => {
      shown.delete(sessionId)
    }
  }, [sessionId])
}

export const threadShown = (sessionId: string): boolean => shown.has(sessionId)
