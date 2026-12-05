// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReaderPrefs } from '../DiffPane'
import { DockHead } from '../../components/review/DockHead'
import { CommitScope, commitFileOnScreen } from '../../components/changes/CommitScope'
import type { ReviewVM } from '../../components/review/reviewVm'
import { CommitReader } from './CommitReader'
import type { HistoryVM } from './historyModel'

export function HistoryBody({ rx, history }: { rx: ReviewVM; history: HistoryVM }): React.JSX.Element {
  const prefs: ReaderPrefs = {
    layout: rx.layout,
    mdView: rx.mdView,
    opts: rx.readerOpts,
    onLayout: rx.setLayoutPersist,
    onMdView: rx.setMdViewPersist,
    onOpt: rx.toggleReaderOpt
  }
  return (
    <div className="rev-body">
      <aside className="rev-files">
        <DockHead rx={rx} />
        <CommitScope history={history} selectedPath={commitFileOnScreen(history)} />
      </aside>
      <section className="review-diff tm-reader">
        <CommitReader history={history} prefs={prefs} />
      </section>
    </div>
  )
}
