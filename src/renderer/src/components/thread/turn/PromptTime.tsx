// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { absoluteTime } from '../../../store'
import { RelShort } from './RelShort'

export function PromptTime({ at }: { at: number }) {
  return (
    <time className="ut-sent" dateTime={new Date(at).toISOString()} data-tip={absoluteTime(at)}>
      <RelShort at={at} />
    </time>
  )
}
