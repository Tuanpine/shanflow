// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalInfo } from '@shared/protocol'
import { RenameableName } from '../../lib/RenameableName'
import { TerminalToolGlyph } from '../../icons'
import { RowTrash } from '../../lib/RowTrash'
import type { ShellState } from './shellState'
import { WorktreeTag } from './WorktreeTag'
import { EqBars } from '../../agents/bgGlyphs'

export function TermRow({
  info,
  state,
  selected,
  onOpen,
  onRename,
  onRemove,
  by
}: {
  info: TerminalInfo
  state: ShellState
  selected: boolean
  onOpen: () => void
  onRename: (name: string) => void
  onRemove?: (() => void) | undefined
  by?: string | undefined
}): React.JSX.Element {
  return (
    <div
      className={`term-row ${state}${selected ? ' sel' : ''}`}
      role="button"
      tabIndex={0}
      aria-current={selected || undefined}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onOpen()
      }}
    >
      <span className="t-ic" aria-hidden="true">
        {state === 'running' ? <EqBars /> : <TerminalToolGlyph />}
      </span>
      <RenameableName
        name={info.name}
        editTitle="Rename terminal"
        onCommit={onRename}
        after={<WorktreeTag name={info.worktree} bare={info.worktree === info.name} />}
      />
      <span className="rt">
        {info.openedByAgent && by && <span className="t-by">by {by}</span>}
        {state !== 'quiet' && <span className={`tstate ${state}`}>{state}</span>}
      </span>
      {onRemove && <RowTrash title={state === 'exited' ? 'Remove' : 'Kill shell'} onRemove={onRemove} />}
    </div>
  )
}
