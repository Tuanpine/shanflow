// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { activateProps } from '../../lib/activate'
import { openFileFromEvent } from '../../lib/openFile'
import { fullWindowTip } from '../../lib/chords'

export { fullWindowTip }

export function FileLink({
  path,
  text,
  className = 'act-openable',
  title
}: {
  path: string
  text: string
  className?: string
  title?: string | undefined
}) {
  return (
    <span
      className={className}
      {...activateProps((e) => openFileFromEvent(e, path))}
      data-tip={title ?? fullWindowTip(text)}
    >
      {text}
    </span>
  )
}
