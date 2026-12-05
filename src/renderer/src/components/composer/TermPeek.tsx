// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { TerminalSnapshot } from '@shared/protocol'
import type { TerminalTag } from '../../store/types'
import { fmtTokens } from '../lib/format'
import { useEscape } from '../lib/overlay/escape'
import { ESC, ownKeyTip } from '../lib/keyHint'
import { Dot, FactGap, Facts } from '../lib/FactDot'

const CHARS_PER_TOKEN = 3

function costLine(snap: TerminalSnapshot | null | undefined): string {
  if (snap === undefined) return ''
  if (snap === null) return '· closed'
  const { text, cut } = snap.excerpt
  const lines = text ? text.split('\n').length : 0
  const count = `${cut ? 'last ' : ''}${lines} line${lines === 1 ? '' : 's'}`
  return `· ${count} · adds ~${fmtTokens(Math.ceil(text.length / CHARS_PER_TOKEN))} tokens`
}

export function TermPeek({ tag, onClose }: { tag: TerminalTag; onClose: () => void }) {
  const [snap, setSnap] = useState<TerminalSnapshot | null | undefined>(undefined)

  useEffect(() => {
    let live = true
    setSnap(undefined)
    window.api.terminalSnapshot(tag.terminalId).then(
      (s) => live && setSnap(s),
      () => live && setSnap(null)
    )
    return () => {
      live = false
    }
  }, [tag.terminalId])

  useEscape(true, onClose)

  const body =
    snap === undefined
      ? 'Reading…'
      : snap === null
        ? 'This terminal is closed. The message will say so, and send no output.'
        : snap.excerpt.text || 'No output yet.'
  const cost = costLine(snap)
  return (
    <div className="ref-peek term-peek">
      <div className="pk-head">
        <span className="pk-g">&gt;_</span>
        <span className="pk-slot">{tag.name}</span>
        <span className="count">
          {cost && (
            <>
              <Dot />
              <FactGap />
              <Facts text={cost.slice(2)} />
            </>
          )}
        </span>
        <button className="pk-x" data-tip="Close" {...ownKeyTip(ESC)} aria-label="Close" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="pk-body" role="document" aria-label={`Output of ${tag.name}, as it would be sent`}>
        {body}
      </div>
    </div>
  )
}
