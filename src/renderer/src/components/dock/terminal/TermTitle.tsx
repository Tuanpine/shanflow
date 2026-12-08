// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalInfo } from '@shared/protocol'
import { RenameableName } from '../../lib/RenameableName'
import { exitLabel } from './termHosts'
import { knowsForeground } from './shellState'
import { keyText } from '../../lib/chords'
import { Facts } from '../../lib/FactDot'
import { WorktreeTag } from './WorktreeTag'
import { HEAD_MARK, HeadButton } from './ItemHead'

type TermState = 'run' | 'idle' | 'wait'
const STATE_TITLE: Record<TermState, string> = {
  run: 'Running',
  idle: 'Idle',
  wait: 'Exited with error'
}

export function TermTitle({ info, onRename }: { info: TerminalInfo; onRename: (name: string) => void }): React.JSX.Element {
  const { exit, busy } = info
  const crashed = exit != null && exit.code != null && exit.code !== 0
  const state: TermState | null = exit ? (crashed ? 'wait' : null) : busy ? 'run' : knowsForeground(info) ? 'idle' : null
  return (
    <>
      {state && <span className={`glyph ${state}`} role="img" aria-label={STATE_TITLE[state]} data-tip={STATE_TITLE[state]} />}
      <RenameableName
        name={info.name}
        editTitle="Rename terminal"
        onCommit={onRename}
        after={<WorktreeTag name={info.worktree} bare={info.worktree === info.name} />}
      />
      {exit && (
        <span className="td-out">
          <span className={`exit-tag${crashed ? ' crash' : ''}`}>
            <Facts text={exitLabel(exit.code)} />
          </span>
        </span>
      )}
    </>
  )
}

export function TermStopButton({ terminalId, last }: { terminalId: string; last?: boolean }): React.JSX.Element {
  return (
    <HeadButton
      label="Stop"
      last={last}
      keyHint={keyText({ ctrl: true, key: 'c' })}
      onClick={() => window.api.sendPtyInput({ terminalId, kind: 'data', data: '\u0003' })}
    >
      {HEAD_MARK.stop}
    </HeadButton>
  )
}
