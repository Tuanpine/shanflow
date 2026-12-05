// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { TimePointReader } from './TimePointReader'

export function TmReaderPane({ maximized }: { maximized: boolean }): React.JSX.Element {
  return (
    <div className={`rev-body md-pane${maximized ? ' maximized' : ''}`}>
      <TimePointReader />
    </div>
  )
}
