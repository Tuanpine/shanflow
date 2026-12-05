// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo } from 'react'
import { useCopyFeedback } from '../../lib/clipboard'
import type { Seam } from './seam'

export const SeamLine = memo(function SeamLine({ word, path, name }: Seam) {
  const caption = (shown?: string) => (
    <span className="cm-t">
      <span className="cm-w">{word}</span>
      {shown && (
        <>
          <span className="cm-sep" />
          <span className="cm-name">{shown}</span>
        </>
      )}
    </span>
  )
  if (path) return <CopyPath path={path} caption={(copied) => caption(copied ? 'Copied' : name)} />
  return (
    <div className="compact-mark is-plain is-scope" role="separator">
      {caption(name)}
    </div>
  )
})

function CopyPath({ path, caption }: { path: string; caption: (copied: boolean) => React.ReactNode }) {
  const { copied, copy } = useCopyFeedback(() => path, 1200)
  return (
    <button type="button" className="compact-mark is-scope" data-tip={path} onClick={copy}>
      {caption(copied)}
    </button>
  )
}
