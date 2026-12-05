// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { GitCommit } from '@shared/protocol'
import { FilterField } from '../../components/lib/FilterField'
import { relAgo } from '../../components/lib/rel-time'
import { isComposing } from '../../components/lib/keyboard'
import { FactDot } from '../../components/lib/FactDot'

const MORE_PX = 120

export interface CommitPage {
  commits: GitCommit[]
  more: boolean
  loading: boolean
  loaded: boolean
}

const matches = (c: GitCommit, q: string): boolean =>
  !q || c.subject.toLowerCase().includes(q) || c.author.toLowerCase().includes(q) || c.hash.startsWith(q)

function CommitRow({ c, on, hot, onHover, onPick }: { c: GitCommit; on: boolean; hot: boolean; onHover: () => void; onPick: () => void }): React.JSX.Element {
  return (
    <div
      className={`cp-row${on ? ' on' : ''}${hot ? ' hot' : ''}`}
      role="option"
      aria-selected={hot}
      onMouseEnter={onHover}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
    >
      <svg className="tick" viewBox="0 0 12 12" fill="none" strokeWidth={1.6}>
        <path d="M2 6.5L4.8 9 10 3.5" />
      </svg>
      <div className="t">
        <div className="s">{c.subject}</div>
        <div className="m">
          <span className="who">{c.author}</span>
          <span>
            <FactDot />
          </span>
          <span>{relAgo(c.at)}</span>
          <span>
            <FactDot />
          </span>
          <code>{c.hash.slice(0, 7)}</code>
        </div>
      </div>
    </div>
  )
}

export function CommitPicker({
  page,
  shown,
  empty,
  onMore,
  onPick
}: {
  page: CommitPage
  shown?: string | null | undefined
  empty: React.ReactNode
  onMore: () => void
  onPick: (c: GitCommit) => void
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [hot, setHot] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const q = query.trim().toLowerCase()
  const hits = page.commits.filter((c) => matches(c, q))

  const near = (): void => {
    const el = listRef.current
    if (el && page.more && !page.loading && el.scrollTop + el.clientHeight > el.scrollHeight - MORE_PX) onMore()
  }
  useEffect(near, [page.commits.length, page.more, page.loading])
  useEffect(() => setHot(0), [q])
  useEffect(() => {
    listRef.current?.querySelector('.cp-row.hot')?.scrollIntoView?.({ block: 'nearest' })
  }, [hot])

  const onKey = (e: React.KeyboardEvent): void => {
    if (isComposing(e)) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      e.stopPropagation()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setHot((h) => Math.max(0, Math.min(hits.length - 1, h + step)))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      const c = hits[hot]
      if (c) onPick(c)
    }
  }

  const blank = page.loaded && page.commits.length === 0
  return (
    <div className="cp" onKeyDown={(e) => e.key !== 'Escape' && e.stopPropagation()}>
      <FilterField
        icon
        className="cp-find"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKey}
        placeholder="Find a commit…"
        aria-label="Find a commit"
      />
      <div className="cp-list" ref={listRef} role="listbox" aria-label="Commits" onScroll={near}>
        {blank ? (
          <div className="cp-none">{empty}</div>
        ) : page.loaded && hits.length === 0 && !page.more ? (
          <div className="cp-none">No commits match.</div>
        ) : (
          hits.map((c, i) => (
            <CommitRow
              key={c.hash}
              c={c}
              on={c.hash === shown}
              hot={i === hot}
              onHover={() => setHot(i)}
              onPick={() => onPick(c)}
            />
          ))
        )}
        {(page.loading || !page.loaded) && <div className="cp-none">Loading…</div>}
      </div>
    </div>
  )
}

export function useFileCommits(path: string): { page: CommitPage; more: () => void } {
  const [page, setPage] = useState<CommitPage>({ commits: [], more: false, loading: false, loaded: false })
  const busy = useRef(false)
  const load = (from: CommitPage): void => {
    if (busy.current || (from.loaded && !from.more)) return
    busy.current = true
    setPage({ ...from, loading: true })
    window.api
      .gitFileLog(path, from.commits.length)
      .then((p) => setPage({ commits: [...from.commits, ...p.commits], more: p.more && p.commits.length > 0, loading: false, loaded: true }))
      .catch(() => setPage({ ...from, more: false, loading: false, loaded: true }))
      .finally(() => (busy.current = false))
  }
  useEffect(() => load({ commits: [], more: false, loading: false, loaded: false }), [path])
  return { page, more: () => load(page) }
}
