// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { STARTERS } from './starter-words'
import './starter-pills.css'

function useFolderEmpty(path: string | null): boolean | null {
  const [read, setRead] = useState<{ path: string; empty: boolean } | null>(null)
  useEffect(() => {
    if (path === null) return
    let live = true
    void window.api.isFolderEmpty(path).then((empty) => live && setRead({ path, empty }))
    return () => {
      live = false
    }
  }, [path])
  if (path === null) return true
  return read?.path === path ? read.empty : null
}

export function Starters({ path, onSend }: { path: string | null; onSend(text: string): void }) {
  const empty = useFolderEmpty(path)
  if (empty === null) return null
  return (
    <div className="ns-starters" role="group" aria-label="Start with">
      {STARTERS[empty ? 'empty' : 'files'].map((t) => (
        <button key={t} type="button" className="ns-starter" data-tip="Send this" onClick={() => onSend(t)}>
          {t}
          <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      ))}
    </div>
  )
}
