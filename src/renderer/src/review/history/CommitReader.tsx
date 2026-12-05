// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { GitCommit } from '@shared/protocol'
import { DiffPane, type ReaderPrefs } from '../DiffPane'
import { fileSteps } from '../reader/fileSteps'
import type { SideTitle } from '../reader/ReaderBar'
import { shownDiff, type HistoryVM } from './historyModel'

function titles(c: GitCommit): SideTitle {
  return {
    base: (
      <>
        <span>Parent</span>
        {c.parent && <span className="ref">{c.parent.slice(0, 7)}</span>}
      </>
    ),
    current: (
      <>
        <span>Commit</span>
        <span className="ref">{c.hash.slice(0, 7)}</span>
      </>
    )
  }
}

export function CommitReader({ history, prefs }: { history: HistoryVM; prefs: ReaderPrefs }): React.JSX.Element | null {
  const h = history.state
  const commit = h?.shown
  if (!h || !commit) return null
  const diff = shownDiff(h)
  const files = diff?.files ?? []
  const file = files.find((f) => f.path === h.file) ?? files[0]
  if (!file) return diff ? <p className="review-empty">This commit has no file changes to show.</p> : null
  const steps = fileSteps(files, file, (f) => history.openFile(f.path))
  return (
    <DiffPane
      {...prefs}
      sessionId={null}
      selected={file}
      summary={diff}
      fileNav={steps.nav}
      files={steps.step}
      titles={titles(commit)}
      ownHead
    />
  )
}
