// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RefObject } from 'react'
import type { DiffLayout } from '@shared/protocol'
import { FileFindBar } from '../components/FileFindBar'
import type { DiffFind } from './useDiffFind'

export function DiffFindBar({
  find,
  layout,
  side,
  barRef
}: {
  find: DiffFind
  layout: DiffLayout
  side: 'l' | 'r'
  barRef: RefObject<HTMLDivElement | null>
}): React.JSX.Element {
  const label =
    layout === 'split' ? (side === 'l' ? 'Find in old side' : 'Find in new side') : 'Find in file'
  return (
    <div className={`diff-find${layout === 'split' ? ` side-${side}` : ''}`} ref={barRef}>
      <FileFindBar
        label={label}
        query={find.query}
        count={find.count}
        onQuery={find.setQuery}
        onNext={find.next}
        onPrev={find.prev}
        onClose={find.close}
      />
    </div>
  )
}
