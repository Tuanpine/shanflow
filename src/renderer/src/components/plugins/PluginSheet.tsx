// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useId, useRef } from 'react'
import type { AgentEngine, PluginOffer, PluginView } from '@shared/protocol'
import { keyText } from '../lib/chords'
import { FactDot } from '../lib/FactDot'
import { onEscape } from '../lib/overlay/escape'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'
import { bringsSentence, countsOf, plural } from './plugin-copy'

export interface PluginAsk {
  title: string
  facts: React.ReactNode
  go: string
  tip: string
  danger?: boolean
  run(): void
}

const from = (marketplace: string, ...rest: string[]): React.ReactNode => (
  <>
    From <b>{marketplace}</b>
    {rest.filter(Boolean).map((s, i) => (
      <Fragment key={i}>
        <FactDot />
        {s}
      </Fragment>
    ))}
  </>
)

export function installAsk(engine: AgentEngine, o: PluginOffer, run: () => void): PluginAsk {
  const parts = o.parts ?? []
  const runs = engine === 'codex' && parts.some((p) => p.kind === 'hooks') ? 'its hooks and code run on this computer as you' : 'its code runs on this computer as you'
  const brings = countsOf(parts).map(({ kind, n }) => plural(n, kind)).join(', ')
  return { title: `Install “${o.name}”?`, facts: from(o.marketplace, brings, runs), go: 'Install', tip: 'New sessions get it', run }
}

export function trustAsk(p: PluginView, run: () => void): PluginAsk {
  const hooks = plural(p.parts.filter((x) => x.kind === 'hooks').length, 'hooks')
  return { title: `Trust the hooks in “${p.name}”?`, facts: from(p.marketplace, hooks, 'they run on this computer as you'), go: 'Trust', tip: 'New sessions run them', run }
}

export function uninstallAsk(p: PluginView, run: () => void): PluginAsk {
  return {
    title: `Uninstall “${p.name}”?`,
    facts: `Removes ${bringsSentence(p.parts) || 'it'} from new sessions`,
    go: 'Uninstall',
    tip: 'Open sessions keep it',
    danger: true,
    run
  }
}

export function PluginSheet({ ask, onCancel }: { ask: PluginAsk; onCancel(): void }) {
  const ref = useRef<HTMLDivElement>(null)
  const factsId = useId()
  useConfirmKeys(ref, true)
  return (
    <div className="exit-scrim" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div
        ref={ref}
        className="sheet plg-sheet"
        role={ask.danger ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-label={ask.title}
        aria-describedby={factsId}
        tabIndex={-1}
        onKeyDown={onEscape(onCancel)}
      >
        <div className="sheet-head">
          <b>{ask.title}</b>
        </div>
        <div className="sheet-body" id={factsId}>
          {ask.facts}
        </div>
        <div className="sheet-actions">
          <button type="button" className="btn default" autoFocus onClick={onCancel}>
            Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          <button type="button" className={ask.danger ? 'btn danger' : 'btn'} data-tip={ask.tip} onClick={ask.run}>
            {ask.go}
          </button>
        </div>
      </div>
    </div>
  )
}
