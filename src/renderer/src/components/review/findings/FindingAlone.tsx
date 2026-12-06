// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { useStore } from '../../../store'
import { openAtRef } from '../../lib/openFile'
import type { ChangesFinding } from '../../changes/findings'
import { FindingCard } from './FindingCard'
import type { FindingsView } from './useFindingsView'

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

export function openFinding(sessionId: string, it: ChangesFinding, away: string | undefined): void {
  if (away) void openAtRef({ sessionId, ref: away, path: it.path, line: it.line })
  else useStore.getState().browseFile(it.path, it.line)
}

export function UnlistedIdent({ path }: { path: string }) {
  return (
    <span className="fname" data-tip={path}>
      <span className="b">{baseName(path)}</span>
      <span className="kind">not changed</span>
    </span>
  )
}

export function FindingAlone({
  it,
  v,
  sessionId,
  onPick,
  foot,
  ownHead
}: {
  it: ChangesFinding
  v: FindingsView
  sessionId: string
  onPick: (id: string) => void
  foot: ReactNode
  ownHead: boolean
}) {
  return (
    <div className="review-diff reader crc-alone">
      {ownHead && (
        <div className="bar">
          <div className="row r1">
            <UnlistedIdent path={it.path} />
          </div>
        </div>
      )}
      <div className="crc-nid">
        {!v.hidden && <FindingCard it={it} v={v} sessionId={sessionId} onPick={onPick} />}
        <span>
          <button type="button" className="crc-lnk" onClick={() => openFinding(sessionId, it, v.away)}>
            Open {baseName(it.path)} at line {it.line}
          </button>{' '}
          {v.away ? `to read it as it is on ${v.away}.` : 'to read it in Files.'}
        </span>
      </div>
      {foot}
    </div>
  )
}
