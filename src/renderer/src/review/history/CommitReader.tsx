// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange, GitCommit } from '@shared/protocol'
import { DiffPane, type ReaderPrefs } from '../DiffPane'
import type { ReaderFindings } from '../readerFindings'
import { fileSteps } from '../reader/fileSteps'
import type { SideTitle } from '../reader/ReaderBar'
import { shownDiff, type GitHistory, type HistoryVM } from './historyModel'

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

export function commitFile(h: GitHistory | null): FileChange | undefined {
  const files = shownDiff(h)?.files ?? []
  return files.find((f) => f.path === h?.file) ?? files[0]
}

export function CommitReader({
  history,
  prefs,
  findings,
  fullText
}: {
  history: HistoryVM
  prefs: ReaderPrefs
  findings?: ReaderFindings | undefined
  fullText?: string | null | undefined
}): React.JSX.Element | null {
  const h = history.state
  const commit = h?.shown
  if (!h || !commit) return null
  const diff = shownDiff(h)
  const files = diff?.files ?? []
  if (findings?.alone) return <>{findings.alone}</>
  const file = commitFile(h)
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
      fullText={fullText}
      findings={findings}
    />
  )
}
