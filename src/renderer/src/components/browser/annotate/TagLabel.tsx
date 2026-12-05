// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { markLabel, type PageMark } from './marks'

export function TagLabel({ mark }: { mark: Pick<PageMark, 'kind' | 'element'> }): React.JSX.Element {
  const label = markLabel(mark)
  const space = mark.kind === 'element' ? label.indexOf(' ') : -1
  if (space < 0) return <b>{label}</b>
  return (
    <>
      <b>{label.slice(0, space)}</b>
      {label.slice(space)}
    </>
  )
}
