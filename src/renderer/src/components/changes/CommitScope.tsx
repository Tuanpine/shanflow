// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange } from '@shared/protocol'
import { ChangesBrowser } from './ChangesBrowser'
import { CommitBlock } from '../../review/history/CommitBlock'
import { shownDiff, type HistoryVM } from '../../review/history/historyModel'
import type { TreeMenuTarget } from '../../fileviewer/TreeRowMenu'

export function commitFileOnScreen(history: HistoryVM): string | undefined {
  const h = history.state
  return h?.file ?? shownDiff(h)?.files[0]?.path
}

export function CommitScope({
  history,
  selectedPath,
  onRowContext
}: {
  history: HistoryVM
  selectedPath?: string | undefined
  onRowContext?: ((t: TreeMenuTarget) => void) | undefined
}): React.JSX.Element {
  const diff = shownDiff(history.state)
  const files = diff?.files ?? []
  return (
    <>
      <CommitBlock history={history} />
      {files.length > 0 ? (
        <ChangesBrowser
          files={files}
          selectedPath={selectedPath}
          onSelect={(f: FileChange) => history.openFile(f.path)}
          onRowContext={onRowContext}
        />
      ) : (
        <div className="flist">{diff && <div className="empty">This commit has no file changes to show.</div>}</div>
      )}
    </>
  )
}
