// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../../store'
import { WINDOW_GLYPH } from '../../lib/placement/icons'
import { Crest } from '../actions/Crest'
import { keyTip } from '../../lib/chords'
import { LineDot } from './Band'

const countWords = (count: number): string =>
  count > 1 ? `${count} background tasks` : count === 1 ? 'background task' : 'background tasks'

export function BgTasksFact({
  count,
  withDot,
  inWindow,
  live
}: {
  count: number
  withDot: boolean
  inWindow: boolean
  live?: boolean
}) {
  const words = countWords(count)
  return (
    <button
      className={`bg-open${withDot ? ' plan-fact num' : ''}${inWindow ? ' in-window' : ''}`}
      data-tip={inWindow ? 'Tasks · in a window' : 'Background tasks'}
      {...keyTip('rail.tasks')}
      aria-label={inWindow ? `${words}, in a window` : words}
      onClick={() => useStore.getState().focusBackgroundTasks()}
    >
      {withDot && <LineDot />}
      <Crest text={words} active={!!live} className="bg-live" />
      {inWindow && (
        <span className="bg-win" aria-hidden="true">
          {WINDOW_GLYPH}
        </span>
      )}
    </button>
  )
}
