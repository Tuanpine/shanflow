// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ArrowUp, Chat, ChevronDown, Image } from '../../icons'
import { chordAria, chordLabel } from '../../lib/chords'
import type { Sticky } from '../hooks/useStickyTurn'

export function TurnSticky({
  sticky,
  show,
  onJump
}: {
  sticky: Pick<Sticky, 'stickyLabel' | 'stickyFull' | 'stickyExpanded' | 'toggleExpand'>
  show: boolean
  onJump: () => void
}) {
  const { stickyLabel: label, stickyFull: fullText, stickyExpanded: expanded, toggleExpand: onToggleExpand } = sticky
  const noExpand = fullText === ''
  return (
    <div
      className={`turn-sticky${show ? ' show' : ''}${expanded ? ' expanded' : ''}${
        noExpand ? ' no-expand' : ''
      }`}
      aria-hidden={!show}
    >
      <button
        className="ts-bar"
        onClick={noExpand ? onJump : onToggleExpand}
        tabIndex={show ? 0 : -1}
        data-tip={noExpand ? 'Jump to message' : 'Show full question'}
        aria-label={
          noExpand ? `Jump to message: ${label.text}` : `Show full question: ${label.text}`
        }
        aria-expanded={noExpand ? undefined : expanded}
        aria-controls={noExpand ? undefined : 'turn-sticky-full'}
      >
        <Chat className="ts-q" />
        {label.imgs > 0 && (
          <span className="ts-imgs">
            <Image />
            {label.imgs > 1 ? label.imgs : ''}
          </span>
        )}
        <span className={`ts-text${label.muted ? ' muted' : ''}`}>{label.text}</span>
        {!noExpand && <ChevronDown className="ts-chev" />}
      </button>
      <div className="ts-full" id="turn-sticky-full">
        <div className="ts-full-text">{fullText}</div>
        <button className="ts-jump" aria-keyshortcuts={chordAria('jumpPrompt')} onClick={onJump}>
          <ArrowUp /> Jump to message <kbd className="ts-kbd">{chordLabel('jumpPrompt')}</kbd>
        </button>
      </div>
    </div>
  )
}
