// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalInfo } from '@shared/protocol'
import { Terminal } from '../icons'
import { Facts } from '../lib/FactDot'

export function terminalState(t: TerminalInfo): string {
  if (t.exit) return `exited · ${t.exit.code ?? '?'}`
  return t.busy ? 'live' : 'idle'
}

export function TerminalMenu({
  items,
  hi,
  setHi,
  onPick
}: {
  items: TerminalInfo[]
  hi: number
  setHi: (i: number) => void
  onPick: (i: number) => void
}) {
  return (
    <div className="mention-pop term-pop">
      <div className="cp-list" id="composer-menu" role="listbox" aria-label="Terminals">
        <div className="cp-group">
          <div className="cp-gh">
            Terminals <span className="n">{items.length}</span>
          </div>
          <div className="cp-rows">
            {items.map((t, i) => (
              <div
                key={t.terminalId}
                id={`mention-opt-${i}`}
                role="option"
                aria-selected={i === hi}
                className={`cp-opt${i === hi ? ' sel' : ''}`}
                data-tip={t.cwd}
                onMouseEnter={() => setHi(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  onPick(i)
                }}
              >
                <span className="gi gi-terminal">
                  <Terminal />
                </span>
                <span className="ot">{t.name}</span>
                <span className="op">
                  <Facts text={terminalState(t)} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
