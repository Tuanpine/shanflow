// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo } from 'react'
import { useComposer } from './composer/useComposer'
import { ComposerView } from './composer/ComposerView'

export const Composer = memo(function Composer() {
  const cx = useComposer()
  return <ComposerView cx={cx} />
})
