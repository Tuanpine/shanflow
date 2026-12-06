// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../../store'
import type { ReaderFindings } from '../../../review/readerFindings'
import type { ReaderFinding } from '../../../review/reader/findings'
import { findingOrdinal, isDrawn } from '../../changes/findings'
import { useFindingsView } from './useFindingsView'
import { FindingsBar } from './FindingsBar'
import { FindingCard } from './FindingCard'
import { FindingLine } from './FindingLine'
import { FindingAlone } from './FindingAlone'
import { useWalkedPath } from './useFindingsView'

export interface UnlistedAt {
  unlisted: boolean
  ownHead: boolean
}

export function useFindingsForReader(
  sessionId: string | null,
  shown: string | undefined,
  at?: UnlistedAt
): ReaderFindings | undefined {
  const v = useFindingsView(sessionId)
  if (!v || !sessionId) return undefined
  const curId = v.cur?.id
  const onPick = (id: string): void => {
    const it = v.items.find((x) => x.id === id)
    if (it) useStore.getState().pickFinding({ sessionId, key: v.review.key, id, file: it.path, shown })
  }
  const items = v.items
    .filter((it) => it.path === shown && (isDrawn(it) || it.id === curId))
    .map((it) => ({
      id: it.id,
      n: findingOrdinal(v.items, it.id),
      line: it.line,
      endLine: it.endLine,
      status: it.status,
      title: it.title
    }))
  const slot = (f: ReaderFinding, cur: boolean): React.ReactNode => {
    const it = v.items.find((x) => x.id === f.id)
    if (!it) return null
    if (cur) return <FindingCard key={it.id} it={it} v={v} sessionId={sessionId} onPick={onPick} />
    return isDrawn(it) && <FindingLine key={it.id} it={it} onPick={onPick} />
  }
  const foot = <FindingsBar v={v} sessionId={sessionId} onPick={onPick} />
  const cur = v.cur
  const alone =
    cur && at?.unlisted && cur.path === shown ? (
      <FindingAlone it={cur} v={v} sessionId={sessionId} onPick={onPick} foot={foot} ownHead={at.ownHead} />
    ) : undefined
  return { items, curId, hidden: v.hidden, onPick, foot, slot, alone }
}

export function usePickedFindings(
  sessionId: string | null,
  at: { listed: readonly { path: string }[] | undefined; picked: string | null | undefined; shown: string | undefined; ownHead: boolean }
): { findings: ReaderFindings | undefined; walked: string | undefined; unlisted: string | null } {
  const walked = useWalkedPath(sessionId)
  const unlisted = !!at.listed && walked != null && at.picked === walked && !at.listed.some((f) => f.path === walked)
  const findings = useFindingsForReader(sessionId, unlisted ? walked : at.shown, { unlisted, ownHead: at.ownHead })
  return { findings, walked, unlisted: unlisted ? walked : null }
}
