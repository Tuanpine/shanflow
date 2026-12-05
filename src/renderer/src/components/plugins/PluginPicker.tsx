// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { AgentEngine, PluginCatalog, PluginOffer } from '@shared/protocol'
import { FilterField } from '../lib/FilterField'
import { Facts } from '../lib/FactDot'
import { bringsLine } from './plugin-copy'
import { reasonOf } from './usePluginRoster'

const api = window.api

export interface PluginPickerProps {
  engine: AgentEngine
  projectId: string
  failures: Record<string, string>
  installing: string | null
  onBack(): void
  onInstall(offer: PluginOffer): void
}

function Offer({ o, failure, installing, onInstall }: { o: PluginOffer; failure?: string | undefined; installing: boolean; onInstall(): void }) {
  return (
    <div className="plg-offer">
      <b>{o.name}</b>
      {o.description && <span className="what">{o.description}</span>}
      {!o.installed && o.parts && o.parts.length > 0 && (
        <span className="brings">
          <Facts text={bringsLine({ parts: o.parts })} />
        </span>
      )}
      <span className="r">
        {o.installed ? (
          <span className="done">Installed</span>
        ) : (
          <button type="button" className="btn" disabled={installing} onClick={onInstall}>
            {installing ? 'Installing…' : 'Install'}
          </button>
        )}
      </span>
      {failure && (
        <div className="plg-err">
          Couldn’t install it.<code>{failure}</code>
        </div>
      )}
    </div>
  )
}

export function PluginPicker({ engine, projectId, failures, installing, onBack, onInstall }: PluginPickerProps) {
  const [catalog, setCatalog] = useState<PluginCatalog | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | undefined>()
  const [q, setQ] = useState('')

  const read = (): void => {
    setFailed(null)
    setCatalog(null)
    api.pluginCatalog(engine, projectId).then(setCatalog, (e: unknown) => setFailed(reasonOf(e)))
  }
  useEffect(read, [engine, projectId])

  const markets = catalog?.marketplaces ?? []
  const market = markets.find((m) => m.name === picked) ?? markets[0]
  const needle = q.trim().toLowerCase()
  const offers = (market?.plugins ?? []).filter((o) => !needle || `${o.name} ${o.description ?? ''}`.toLowerCase().includes(needle))

  const body = (): React.ReactNode => {
    if (failed !== null)
      return (
        <div className="plg-whole">
          <b>Couldn’t read the marketplaces</b>
          <code>{failed}</code>
          <button type="button" className="btn" onClick={read}>
            Try again
          </button>
        </div>
      )
    if (!catalog) return <div className="plg-whole reading">Reading plugins…</div>
    if (!market) return <p className="plg-none">No marketplaces added.</p>
    if (market.failure)
      return (
        <div className="plg-whole">
          <b>Couldn’t read {market.name}</b>
          <code>{market.failure}</code>
          <button type="button" className="btn" onClick={read}>
            Try again
          </button>
        </div>
      )
    if (market.plugins.length === 0) return <p className="plg-none">No plugins in {market.name}.</p>
    if (offers.length === 0) return <p className="plg-none">No plugins match “{q}”.</p>
    return offers.map((o) => <Offer key={o.id} o={o} failure={failures[o.id]} installing={installing === o.id} onInstall={() => onInstall(o)} />)
  }

  return (
    <>
      <div className="plg-pick-top">
        <button type="button" className="plg-back" onClick={onBack}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M7.5 2 3.5 6l4 4" />
          </svg>
          Plugins
        </button>
        {market && (
          <FilterField
            icon
            placeholder={`Filter ${market.name}`}
            aria-label="Filter this marketplace"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onClear={() => setQ('')}
          />
        )}
      </div>
      {markets.length > 0 && (
        <div className="plg-pick-mk">
          <div className="seg" role="radiogroup" aria-label="Marketplace">
            {markets.map((m) => (
              <button
                type="button"
                key={m.name}
                role="radio"
                aria-checked={m === market}
                className={m === market ? 'active' : ''}
                onClick={() => (setPicked(m.name), setQ(''))}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="plg-cat">{body()}</div>
    </>
  )
}
