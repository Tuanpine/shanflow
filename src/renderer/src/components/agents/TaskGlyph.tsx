// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ToolGlyph } from '../icons'
import type { TaskKind } from '../../tasks/task-kind'

function Eye() {
  return (
    <svg
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function TaskGlyph({ kind }: { kind: TaskKind }) {
  switch (kind) {
    case 'command':
      return <ToolGlyph kind="bash" />
    case 'monitor':
      return <Eye />
    case 'subagent':
    case 'workflow':
    case 'remote':
      return <ToolGlyph kind="task" />
  }
}
