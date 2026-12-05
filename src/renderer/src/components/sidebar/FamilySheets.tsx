// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Session } from '@shared/protocol'
import { useStore } from '../../store'
import { childrenOf } from '../../store/nesting'
import { userTurns } from '../../store/aside-model'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { onEscape } from '../lib/overlay/escape'
import { keyText } from '../lib/chords'
import { DetachConfirm } from './DetachConfirm'
import type { MenuPos } from './RailMenu'
import { trace } from '../lib/trace'
import { FactDot } from '../lib/FactDot'

const log = trace('sidebar')

export type RowSheetKind =
  | { kind: 'delete' }
  | { kind: 'archive' }
  | { kind: 'detach'; at: MenuPos; parentTitle?: string | undefined }

const plural = (n: number): string => `${n} session${n === 1 ? '' : 's'}`

export type Fact = readonly [count: number, what: string] | string

export const factsLine = (facts: readonly Fact[]): React.ReactNode =>
  facts.map((f, i) => (
    <Fragment key={i}>
      {i > 0 && <FactDot />}
      {typeof f === 'string' ? (
        i === 0 ? f.charAt(0).toUpperCase() + f.slice(1) : f
      ) : (
        <>
          <b>{f[0]}</b> {f[1]}
        </>
      )}
    </Fragment>
  ))

export interface SheetAction {
  label: string
  title?: string
  run: () => void
}

export function ConfirmSheet({
  label,
  mark,
  head,
  aside,
  body,
  safe,
  danger,
  className,
  onClose
}: {
  label: string
  mark?: React.ReactNode
  head: React.ReactNode
  aside?: React.ReactNode
  body?: React.ReactNode
  safe?: SheetAction
  danger?: SheetAction
  className?: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const factsId = useId()
  useConfirmKeys(ref, true)
  const button = (a: SheetAction, cls: string) => (
    <button
      type="button"
      className={cls}
      data-tip={a.title}
      onClick={() => {
        onClose()
        a.run()
      }}
    >
      {a.label}
    </button>
  )

  return createPortal(
    <div
      className="exit-scrim"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        ref={ref}
        className={className ? `sheet ${className}` : 'sheet'}
        role="alertdialog"
        aria-modal="true"
        aria-label={label}
        aria-describedby={body ? factsId : undefined}
        tabIndex={-1}
        onKeyDown={onEscape(onClose)}
      >
        <div className="sheet-head">
          {mark}
          <b>{head}</b>
          {aside}
        </div>
        {body && (
          <div className="sheet-body" id={factsId}>
            {body}
          </div>
        )}
        <div className="sheet-actions">
          {safe && button(safe, 'btn primary')}
          <button type="button" className={safe ? 'btn' : 'btn default'} autoFocus onClick={onClose}>
            Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          {danger && button(danger, 'btn danger')}
        </div>
      </div>
    </div>,
    document.body
  )
}

const useKids = (session: Session): number => useStore((s) => childrenOf(s.sessions, session.id).length)

function useTurns(sessionId: Session['id']): number {
  const thread = useStore((s) => s.threads[sessionId])
  const [read, setRead] = useState(0)
  useEffect(() => {
    if (thread) return
    let live = true
    window.api
      .getHistory(sessionId, { all: true })
      .then((p) => live && setRead(p.items.filter((it) => it.kind === 'user').length))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [sessionId, thread])
  return thread ? userTurns(thread) : read
}

export function DeleteSessionSheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const deleteSession = useStore((s) => s.deleteSession)
  const turns = useTurns(session.id)
  const kids = useKids(session)
  const facts: Fact[] = []
  if (turns > 0) facts.push([turns, turns === 1 ? 'turn' : 'turns'])
  if (kids > 0) facts.push([kids, kids === 1 ? 'session under it stays' : 'sessions under it stay'])
  return (
    <ConfirmSheet
      label="Delete session"
      className="del-session"
      head={`Delete “${session.title}”?`}
      body={factsLine([...facts, "can't be undone"])}
      danger={{
        label: 'Delete',
        run: () => {
          log('rail-menu', { action: 'delete', sessionId: session.id })
          void deleteSession(session.id)
        }
      }}
      onClose={onClose}
    />
  )
}

function ArchiveFamilySheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const archiveSession = useStore((s) => s.archiveSession)
  const kids = useKids(session)
  return (
    <ConfirmSheet
      label="Archive session"
      head={`Archive “${session.title}” and the ${plural(kids)} under it?`}
      body="They’re archived with it. You can restore any of them from Archived."
      safe={{
        label: 'Archive',
        run: () => {
          log('rail-menu', { action: 'archive', sessionId: session.id, kids })
          void archiveSession(session.id)
        }
      }}
      onClose={onClose}
    />
  )
}

export function RowSheet({ sheet, session, onClose }: { sheet: RowSheetKind; session: Session; onClose: () => void }) {
  switch (sheet.kind) {
    case 'delete':
      return <DeleteSessionSheet session={session} onClose={onClose} />
    case 'archive':
      return <ArchiveFamilySheet session={session} onClose={onClose} />
    case 'detach':
      return (
        <DetachConfirm
          child={session}
          parentTitle={sheet.parentTitle}
          at={sheet.at}
          onClose={onClose}
        />
      )
  }
}
