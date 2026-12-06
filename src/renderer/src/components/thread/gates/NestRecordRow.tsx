// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { NestRecord, SessionId } from '@shared/protocol'
import { formatClock } from '@shared/schedule-time'
import { absoluteTime, useStore, type ThreadItem } from '../../../store'
import { NestUp } from '../../icons'
import { ReportLine } from '../turn/ReportTurn'
import { FactDot } from '../../lib/FactDot'
import { ScheduleNoteRow } from './ScheduleNoteRow'

type NestRecordItem = Extract<ThreadItem, { role: 'nestRecord' }>

const backgroundTasks = (n: number): string => `${n} background task${n === 1 ? '' : 's'}`

export function NestRecordRow({ item }: { item: NestRecordItem }) {
  const { record } = item
  if (record.kind === 'schedule') return <ScheduleNoteRow note={record.note} at={record.at} />
  if (record.kind === 'report-in') return <div className="turn report"><ReportLine row={record.row} at={record.at} /></div>
  return (
    <div className="perm-note nest-rec">
      <NestUp />
      <span className="nr-t">{recordLine(record)}</span>
    </div>
  )
}

function recordLine(record: Exclude<NestRecord, { kind: 'schedule' | 'report-in' }>): ReactNode {
  if (record.kind === 'report-waits')
    return <span className="wait">{`Report waits — ${backgroundTasks(record.count)} still running`}</span>
  const peer = <PeerName id={record.peerId} title={record.peerTitle} />
  const time = (
    <span data-tip={absoluteTime(record.at)}>
      <FactDot />
      {formatClock(record.at)}
    </span>
  )
  switch (record.kind) {
    case 'reported':
      return <>Reported to {peer}{time}</>
    case 'detached-child':
      return (
        <>
          Detached
          <FactDot />
          {peer}
          <FactDot />
          it no longer reports here{time}
        </>
      )
    case 'detached-from':
      return <>Detached from {peer}{time}</>
  }
}

function PeerName({ id, title }: { id: SessionId; title: string }) {
  const live = useStore((s) => s.sessions.find((x) => x.id === id)?.title)
  const openSession = useStore((s) => s.openSession)
  if (live === undefined) return <b>{title}</b>
  return (
    <button type="button" className="nm" data-tip={`Open “${live}”`} onClick={() => void openSession(id)}>
      <b>{live}</b>
    </button>
  )
}
