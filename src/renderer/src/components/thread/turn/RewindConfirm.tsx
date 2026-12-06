// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { RewindFilesPreview } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../../store'
import { sessionEngineOf } from '../../../store/context-window'
import { useDismiss } from '../../lib/overlay/useDismiss'
import { ladderYield } from '../../lib/overlay/useAppPopover'
import { useConfirmKeys } from '../../lib/overlay/useConfirmKeys'
import { RESTORE_REASON, filesLabel, restoreCounts, rewindModelSwitch, type RestoreBlock } from './rewind-facts'
import { keyText } from '../../lib/chords'
import { FactDot, Facts } from '../../lib/FactDot'

export type PopAt = { top: number; right: number }
type Counts = { reverted: number; removed: number }
type Choice = { counts: Counts } | { block: RestoreBlock } | undefined

const api = window.api

const choiceOf = (p: RewindFilesPreview): Choice =>
  p.unavailableReason ? { block: p.unavailableReason } : { counts: restoreCounts(p.files) }

function useRestoreChoice(sid: string, checkpointUuid: string): Choice {
  const engine = useStore((s) => sessionEngineOf(s, sid))
  const [choice, setChoice] = useState<Choice>(engine !== 'claude' ? { block: engine } : undefined)
  useEffect(() => {
    if (engine !== 'claude') return
    let live = true
    api.previewRewindFiles(sid, checkpointUuid).then(
      (p) => live && setChoice(choiceOf(p)),
      () => live && setChoice({ block: 'session-not-live' })
    )
    return () => {
      live = false
    }
  }, [engine, sid, checkpointUuid])
  return choice
}

function useModelNote(sid: string, itemId: string): string | undefined {
  return useStore((s) => {
    const items = s.threads[sid] ?? []
    const idx = items.findIndex((it) => it.id === itemId)
    const current = s.effectiveOptions(sid).model
    const sw = rewindModelSwitch({ items, idx, turnWork: s.turnWork, current, models: s.supportedModels })
    return sw && `Ran on ${sw.ran}, not ${sw.now} · next send re-writes the context cold`
  })
}

export function RewindConfirm({
  sid,
  item,
  anchor,
  at,
  onRewind,
  onClose
}: {
  sid: string
  item: Extract<ThreadItem, { role: 'user' }>
  anchor: React.RefObject<HTMLButtonElement | null>
  at: PopAt
  onRewind: (restore?: Counts) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const choice = useRestoreChoice(sid, item.checkpointUuid!)
  const modelNote = useModelNote(sid, item.id)
  const reason = choice && 'block' in choice ? RESTORE_REASON[choice.block] : undefined
  useDismiss(true, [ref, anchor], onClose, { yieldWhen: ladderYield })
  useConfirmKeys(ref, false)
  useEffect(() => {
    const onScroll = (e: Event): void => {
      if (anchor.current && (e.target as Node).contains(anchor.current)) onClose()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [anchor, onClose])
  return createPortal(
    <div className="rw-pop confirm" ref={ref} style={at} role="dialog" aria-labelledby={titleId}>
      <b className="rw-t" id={titleId}>
        Rewind to here?
      </b>
      {modelNote && (
        <p className="rw-fact">
          <Facts text={modelNote} />
        </p>
      )}
      {reason && <p className="rw-fact">{reason}</p>}
      <div className="rw-actions">
        <button
          type="button"
          className="btn primary"
          autoFocus
          data-tip="Files stay as they are"
          onClick={() => onRewind()}
        >
          Rewind
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
        </button>
        {choice && 'counts' in choice && (
          <RestoreButton counts={choice.counts} onRestore={() => onRewind(choice.counts)} />
        )}
      </div>
    </div>,
    document.body
  )
}

function RestoreButton({ counts, onRestore }: { counts: Counts; onRestore: () => void }) {
  return (
    <button
      type="button"
      className="btn danger rw-restore"
      data-tip="Also restores changed files"
      onClick={onRestore}
    >
      Rewind &amp; restore <b>{filesLabel(counts.reverted + counts.removed)}</b>
      {counts.removed > 0 && (
        <>
          <FactDot />
          <b>{counts.removed} removed</b>
        </>
      )}
    </button>
  )
}
