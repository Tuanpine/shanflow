// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProviderId, ProviderStatus } from '@shared/protocol'
import { PROVIDERS, providerUsable } from '@shared/providers'

export function providerSegmentReason(p: ProviderStatus): string | null {
  if (providerUsable(PROVIDERS[p.id], p.enabled, p.hasKey)) return null
  if (p.keyRequired && !p.hasKey) return 'No API key'
  return 'Turned off'
}

export function ProviderBar({
  providers,
  prov,
  switchProv
}: {
  providers: ProviderStatus[]
  prov: ProviderId | null
  switchProv: (p: ProviderId | null) => void
}) {
  return (
    <div className="prov-bar">
      <div className="prov-seg" role="tablist" aria-label="Provider">
        <button
          type="button"
          role="tab"
          className={`pseg${prov === null ? ' on' : ''}`}
          aria-selected={prov === null}
          onClick={() => switchProv(null)}
        >
          Anthropic
        </button>
        {providers.map((p) => {
          const reason = providerSegmentReason(p)
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              className={`pseg${prov === p.id ? ' on' : ''}`}
              aria-selected={prov === p.id}
              disabled={!!reason}
              data-tip={reason ?? undefined}
              onClick={() => switchProv(p.id)}
            >
              {p.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
