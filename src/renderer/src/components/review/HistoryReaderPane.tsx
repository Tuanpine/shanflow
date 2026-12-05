// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { CommitReader } from '../../review/history/CommitReader'
import { useReaderPrefs } from './TimePointReader'
import { useStoreHistory } from './useHistoryVm'

export function useHistoryOn(): boolean {
  return useStore((s) => s.gitHistory?.shown != null && s.gitHistory.sessionId === s.activeId)
}

export function HistoryReaderPane({ maximized }: { maximized: boolean }): React.JSX.Element {
  const prefs = useReaderPrefs()
  const history = useStoreHistory(useStore((s) => s.activeId))
  return (
    <div className={`rev-body md-pane${maximized ? ' maximized' : ''}`}>
      <section className="review-diff tm-reader">
        <CommitReader history={history} prefs={prefs} />
      </section>
    </div>
  )
}
