// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { CommitReader, commitFile } from '../../review/history/CommitReader'
import { shownDiff } from '../../review/history/historyModel'
import { useTextAtRef } from '../../review/useTextAtRef'
import { useReaderPrefs } from './TimePointReader'
import { useStoreHistory } from './useHistoryVm'
import { usePickedFindings } from './findings/useFindingsForReader'

export function useHistoryOn(): boolean {
  return useStore((s) => s.gitHistory?.shown != null && s.gitHistory.sessionId === s.activeId)
}

export function HistoryReaderPane({ maximized }: { maximized: boolean }): React.JSX.Element {
  const prefs = useReaderPrefs()
  const activeId = useStore((s) => s.activeId)
  const history = useStoreHistory(activeId)
  const file = commitFile(history.state)
  const { findings, unlisted } = usePickedFindings(activeId, {
    listed: shownDiff(history.state)?.files,
    picked: history.state?.file,
    shown: file?.path,
    ownHead: true
  })
  const folds = !unlisted && !!findings?.items.length && !file?.binary && (file?.changeType === 'M' || file?.changeType === 'R')
  const text = useTextAtRef(activeId, history.state?.shown?.hash, folds ? file?.path : undefined)
  return (
    <div className={`rev-body md-pane${maximized ? ' maximized' : ''}`}>
      <section className="review-diff tm-reader">
        <CommitReader history={history} prefs={prefs} findings={findings} fullText={folds ? (text ?? null) : undefined} />
      </section>
    </div>
  )
}
