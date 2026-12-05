// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { useStore } from '../../store'
import type { HistoryGap } from '../../store/thread-reconcile'
import { trace } from '../lib/trace'

const log = trace('thread')

const fmtMb = (bytes: number): string => `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const gapSize = (gap: HistoryGap): string => (gap.bytes > 0 ? fmtMb(gap.bytes) : `${gap.items} items`)

export function HistoryNotices({ sessionId }: { sessionId: string }) {
  const historyError = useStore((s) => s.historyState[sessionId] === 'error')
  const historyGap = useStore((s) => s.historyGap[sessionId])
  const [loadingGap, setLoadingGap] = useState(false)

  useEffect(() => {
    if (historyError) log.error('history-error', { sessionId })
  }, [historyError, sessionId])

  const loadAll = async (): Promise<void> => {
    log('load-full-history', { sessionId, ...historyGap })
    setLoadingGap(true)
    try {
      await useStore.getState().loadFullHistory(sessionId)
    } finally {
      setLoadingGap(false)
    }
  }

  return (
    <>
      {historyError && (
        <div className="history-error">
          <span>Couldn’t load this session’s history.</span>
          <button
            onClick={() => {
              log('history-retry', { sessionId })
              void useStore.getState().retryHistory(sessionId)
            }}
          >
            Retry
          </button>
        </div>
      )}
      {historyGap && (
        <div className="history-gap">
          <span>Earlier history isn’t loaded ({gapSize(historyGap)})</span>
          <button onClick={() => void loadAll()} disabled={loadingGap}>
            {loadingGap ? 'Loading…' : 'Load all'}
          </button>
        </div>
      )}
    </>
  )
}
