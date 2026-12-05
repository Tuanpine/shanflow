// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function RevStats({
  files,
  additions,
  deletions
}: {
  files: number
  additions: number
  deletions: number
}): React.JSX.Element {
  const total = additions + deletions
  const pct = total === 0 ? 0 : Math.round((additions / total) * 100)
  return (
    <span className="stats">
      <span className="files">
        {files} file{files === 1 ? '' : 's'} changed
      </span>
      <span className="delta">
        <span className="add">+{additions}</span>
        <span className="del">−{deletions}</span>
      </span>
      <span
        className="diffbar"
        role="img"
        aria-label={`${additions} added, ${deletions} removed`}
      >
        <i style={{ width: `${pct}%` }} />
      </span>
    </span>
  )
}
