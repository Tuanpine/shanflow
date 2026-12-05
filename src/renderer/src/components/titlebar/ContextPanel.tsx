// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { LARGE_CONTEXT_WINDOW } from '@shared/protocol'
import { relTime, useStore } from '../../store'
import { asideTokens } from '../../store/aside-selectors'
import type { SessionUsage } from '../../store/usage-types'
import { trace } from '../lib/trace'
import { burnChipTitle, type lastBurnOf } from '../lib/burn'
import { modelShortLabel } from '../lib/model-label'
import { PROVIDERS, parseProviderModel } from '@shared/providers'
import { CeilingControl } from './CeilingControl'
import { fmtCount, type ContextReadout } from './context-readout'
import { FactDot } from '../lib/FactDot'

const log = trace('app')

export function ContextPanel({
  sessionId,
  usage,
  readout,
  burn,
  onLeave
}: {
  sessionId: string
  usage: SessionUsage
  readout: ContextReadout
  burn: ReturnType<typeof lastBurnOf>
  onLeave: () => void
}): React.JSX.Element {
  const modelValue = useStore((s) => s.effectiveOptions(sessionId).model)
  const providerOf = useStore((s) => parseProviderModel(s.effectiveOptions(sessionId).model).provider)
  const supportedModels = useStore((s) => s.supportedModels)
  const lastCompaction = useStore((s) => s.lastCompaction[sessionId])
  const projectId = useStore((s) => s.sessions.find((x) => x.id === sessionId)?.projectId)
  const openUsage = useStore((s) => s.openUsage)
  const asideSpent = useStore((s) => asideTokens(s.asides[sessionId]))

  const { window, pct, compactAt, remaining } = readout
  const totalTokens = usage.tokens + asideSpent
  const reach = (action: string): void => {
    log('context-meter', { action })
    if (projectId) openUsage(projectId)
    onLeave()
  }

  return (
    <>
      <div className="ctxp-line">
        <span className="ctxp-pct num">{pct}%</span>
        <CeilingControl sessionId={sessionId} window={window} pct={pct} at={compactAt} />
        <span
          className="ctxp-win num"
          data-tip={modelShortLabel(parseProviderModel(modelValue).model, supportedModels)}
        >
          {fmtCount(window)}
        </span>
      </div>
      <div className="ctxp-body">
        <div className="ctxp-row">
          <span className="k">
            Auto-compacts at <b className="cur num">{fmtCount(compactAt)}</b>
            {window < LARGE_CONTEXT_WINDOW && (
              <span data-tip="Fixed below 1M">
                <FactDot />
                fixed
              </span>
            )}
          </span>
          <span className="v num">{remaining > 0 ? `${fmtCount(remaining)} left` : 'on next send'}</span>
        </div>
        {lastCompaction && (
          <button
            type="button"
            className="ctxp-row ctxp-go"
            data-tip={[
              lastCompaction.preTokens != null && lastCompaction.postTokens != null
                ? `${fmtCount(lastCompaction.preTokens)} → ${fmtCount(lastCompaction.postTokens)}`
                : null,
              lastCompaction.initiator
            ]
              .filter(Boolean)
              .join(' · ') || 'Compaction record'}
            onClick={() => reach('compaction-record')}
          >
            <span className="k">Last compaction</span>
            <span className="v">
              {relTime(lastCompaction.at) === 'now' ? 'just now' : `${relTime(lastCompaction.at)} ago`}
            </span>
            <span className="go">↗</span>
          </button>
        )}
        {burn && (
          <button
            type="button"
            className="ctxp-row ctxp-go"
            data-tip={burnChipTitle(burn)}
            onClick={() => reach('burn-record')}
          >
            <span className="k">Last cold write</span>
            <span className="v num">{fmtCount(burn.tokens)}</span>
            <span className="go">↗</span>
          </button>
        )}
      </div>
      {totalTokens > 0 && (
        <div className="ctxp-foot">
          <div className="ctxp-row">
            <span className="k">Session total</span>
            <span
              className="v num"
              data-tip={asideSpent > 0 ? `Estimate · incl. ${fmtCount(asideSpent)} in side chats` : 'Estimate'}
            >
              {fmtCount(totalTokens)} tokens
              <FactDot />
              {providerOf ? `billed via ${PROVIDERS[providerOf].label}` : `$${usage.costUsd.toFixed(2)}`}
            </span>
          </div>
        </div>
      )}
    </>
  )
}
