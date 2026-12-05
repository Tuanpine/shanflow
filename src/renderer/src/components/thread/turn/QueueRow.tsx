// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Dispatch, SetStateAction } from 'react'
import type { QueueItemView } from '@shared/protocol'
import { isBareCommand } from '@shared/slash-commands'
import { useStore } from '../../../store'
import type { QueuedPrompt } from '../../../store/types'
import { ChevronDown, ChevronUp, Close, Edit, SteerUp } from '../../icons'
import { trace } from '../../lib/trace'
import { QueuedPromptText } from './QueuedPromptText'

const log = trace('queue')

export interface QueueDrag {
  dragId: string | null
  overId: string | null
  setDragId: Dispatch<SetStateAction<string | null>>
  setOverId: Dispatch<SetStateAction<string | null>>
  drop(targetId: string): void
}

function MoveButtons({ pos, n, move }: { pos: number; n: number; move: (dir: -1 | 1) => void }) {
  return (
    <>
      <button className="qt-move" data-dir="-1" aria-label="Move up" data-tip="Move up" aria-disabled={pos === 1} onClick={() => move(-1)}>
        <ChevronUp />
      </button>
      <button className="qt-move" data-dir="1" aria-label="Move down" data-tip="Move down" aria-disabled={pos === n} onClick={() => move(1)}>
        <ChevronDown />
      </button>
    </>
  )
}

function rowClass(item: QueueItemView, drag: QueueDrag, lifting: boolean): string {
  return `qt-row${item.kind === 'inbound' ? ' inbound' : ''}${
    drag.dragId === item.id ? ' dragging' : ''
  }${drag.overId === item.id && drag.dragId !== item.id ? ' drop-target' : ''}${lifting ? ' lifting' : ''}`
}

const editable = (item: QueueItemView, prompt: QueuedPrompt | undefined): boolean =>
  !!prompt || !(item.hasImages || item.hasFiles || item.hasNotes)

function RowEnd({ sessionId, item, prompt }: { sessionId: string; item: QueueItemView; prompt: QueuedPrompt | undefined }) {
  const s = useStore.getState()
  if (item.kind !== 'own')
    return (
      <button
        className="qt-x"
        aria-label="Decline"
        data-tip="Decline"
        onClick={() => {
          log('decline', { sid: sessionId, id: item.id })
          s.declineInbound(sessionId, item.id)
        }}
      >
        <Close />
      </button>
    )
  return (
    <>
      {editable(item, prompt) && (
        <button
          aria-label="Edit in composer"
          data-tip="Edit"
          onClick={() => {
            log('edit', { sid: sessionId, id: item.id })
            s.editQueued(sessionId, item.id)
          }}
        >
          <Edit />
        </button>
      )}
      <button
        className="qt-x"
        aria-label="Remove from queue"
        data-tip="Remove"
        onClick={() => {
          log('remove', { sid: sessionId, id: item.id })
          s.removeQueued(sessionId, item.id)
        }}
      >
        <Close />
      </button>
    </>
  )
}

export function QueueRow({
  sessionId,
  item,
  pos,
  n,
  prompt,
  lifting,
  drag,
  onMove,
  onSteerIn
}: {
  sessionId: string
  item: QueueItemView
  pos: number
  n: number
  prompt: QueuedPrompt | undefined
  lifting: boolean
  drag: QueueDrag
  onMove: (dir: -1 | 1) => void
  onSteerIn: () => void
}) {
  return (
    <li
      className={rowClass(item, drag, lifting)}
      data-qid={item.id}
      onDragOver={(e) => {
        if (drag.dragId && drag.dragId !== item.id) {
          e.preventDefault()
          drag.setOverId(item.id)
        }
      }}
      onDragLeave={() => drag.setOverId((o) => (o === item.id ? null : o))}
      onDrop={(e) => {
        e.preventDefault()
        drag.drop(item.id)
      }}
    >
      <span
        className="qt-grip"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          drag.setDragId(item.id)
        }}
        onDragEnd={() => {
          drag.setDragId(null)
          drag.setOverId(null)
        }}
      >
        ⋮⋮
      </span>
      <span className="qt-pos num">{pos}</span>
      {item.kind === 'inbound' && (
        <span className="qt-from" data-tip={item.from?.project}>
          ↘ {item.from?.title}
        </span>
      )}
      <QueuedPromptText item={item} prompt={prompt} />
      <span className="qt-tools">
        {n > 1 && <MoveButtons pos={pos} n={n} move={onMove} />}
        {!isBareCommand(item.text) && (
          <button
            className="steer-in"
            aria-label="Steer into the running turn now"
            data-tip="Steer now"
            onClick={onSteerIn}
          >
            <SteerUp />
          </button>
        )}
        <RowEnd sessionId={sessionId} item={item} prompt={prompt} />
      </span>
    </li>
  )
}
