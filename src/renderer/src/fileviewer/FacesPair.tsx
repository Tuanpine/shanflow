// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Code, RenderedPage } from '../components/icons'

export function FacesPair({
  rendered,
  onShow,
  rule = true
}: {
  rendered: boolean
  onShow: (asRendered: boolean) => void
  rule?: boolean | undefined
}): React.JSX.Element {
  return (
    <>
      <div className="seg faces" role="group" aria-label="View as">
        <button
          className={rendered ? 'active' : ''}
          data-tip="Rendered"
          aria-label="Rendered"
          aria-pressed={rendered}
          onClick={() => onShow(true)}
        >
          <RenderedPage />
        </button>
        <button
          className={rendered ? '' : 'active'}
          data-tip="Raw"
          aria-label="Raw"
          aria-pressed={!rendered}
          onClick={() => onShow(false)}
        >
          <Code />
        </button>
      </div>
      {rule && <span className="qv-rule" aria-hidden="true" />}
    </>
  )
}
