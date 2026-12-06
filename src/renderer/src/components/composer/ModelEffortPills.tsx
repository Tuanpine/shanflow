// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../../store'
import { turnRunning } from '../../store/session-status'
import type { AgentEngine, ModelId, ProviderId, SupportedModel } from '@shared/protocol'
import { parseProviderModel } from '@shared/providers'
import { ENGINE_NAME, isExternalEngine } from '@shared/engines'
import { Check } from '../icons'
import { listedModel, modelShortLabel } from '../lib/model-label'
import { fmtBurn } from '../lib/burn'
import { useDropdown } from './useDropdown'
import { usePillMenu } from './usePillMenu'
import { useOptionCascade } from './useOptionCascade'
import { EffortPill } from './EffortPill'
import { rungsFor } from './effort-rungs'
import { newEngineView, modelWindowLabel, optionPatch, pillEngine, pillModel, scopeModels, upSwitchBurns } from './engine-models'
import type { PillMenu } from './pill-menu'
import { trace } from '../lib/trace'
import { keyText } from '../lib/chords'
import { FastMark, FastSwitch } from './FastSwitch'
import { OutputStyleMenu } from './OutputStyleMenu'
import { CodeReviewMenu } from './CodeReviewMenu'
import { ProviderBar, providerSegmentReason } from './ProviderBar'

export { modelWindowLabel, scopeModels }
export { providerSegmentReason } from './ProviderBar'

const log = trace('composer')

function rowTitle(m: SupportedModel, engine: AgentEngine, models: SupportedModel[]): string {
  if (/default/i.test(m.displayName)) return modelShortLabel(m.value, models)
  const sep = m.description.indexOf('·')
  if (isExternalEngine(engine) || sep < 0) return m.displayName
  return m.description.slice(0, sep).trim().replace(/\s*with 1M context/i, ' 1M')
}

type EmptyRowProps = { engine: AgentEngine; scoped: number; total: number; closeMenu: () => void }

function EngineEmptyRow({ engine, scoped, total, closeMenu }: EmptyRowProps) {
  const openSettings = useStore((s) => s.openSettings)
  if (!isExternalEngine(engine) || scoped > 0 || total === 0) return null
  const open = (): void => {
    closeMenu()
    openSettings(engine)
  }
  return (
    <button type="button" role="menuitem" className="model-option model-empty" onClick={open}>
      No {ENGINE_NAME[engine]} models — see Settings → {ENGINE_NAME[engine]}
    </button>
  )
}

function ModelPill({
  pillMenu,
  setPillMenu
}: {
  pillMenu: PillMenu
  setPillMenu: (fn: (m: PillMenu) => PillMenu) => void
}) {
  const supportedModels = useStore((s) => s.supportedModels)
  const ensureSupportedModels = useStore((s) => s.ensureSupportedModels)
  const providers = useStore((s) => s.providers)
  const model = listedModel(useStore(pillModel), supportedModels)
  const newEngine = useStore(newEngineView)
  const engine = useStore(pillEngine)
  const running = useStore((s) => turnRunning(s, s.activeId))
  const contextTokens = useStore((s) =>
    s.activeId ? (s.usage[s.activeId]?.contextTokens ?? 0) : 0
  )
  const { setOption, scope } = useOptionCascade()
  const [armed, setArmed] = useState<ModelId | null>(null)
  const [prov, setProv] = useState<ProviderId | null>(null)
  const [showOlder, setShowOlder] = useState(false)

  const open = pillMenu === 'model'
  useEffect(() => {
    if (!open) {
      setArmed(null)
      setShowOlder(false)
      return
    }
    ensureSupportedModels()
    const p = parseProviderModel(model).provider
    setProv(p && providers.some((s) => s.id === p && !providerSegmentReason(s)) ? p : null)
  }, [open])

  const setModel = (m: ModelId) => {
    log('model', { value: m, scope: newEngine ? `new-${newEngine}` : scope() })
    setOption(optionPatch(useStore.getState(), 'model', m))
  }

  const offerFires = (to: ModelId) => upSwitchBurns(engine, model, to, contextTokens)
  const pick = (m: ModelId) => {
    if (m === model) {
      setPillMenu(() => null)
      return
    }
    if (offerFires(m) && armed !== m) {
      setArmed(m)
      return
    }
    setModel(m)
    setPillMenu(() => null)
  }

  const switchProv = (p: ProviderId | null) => {
    setProv(p)
    setArmed(null)
  }

  const { triggerRef, style } = useDropdown(open, 300)
  const { menuRef, onKeyDown, onTrigger } = usePillMenu(open && !!style, () => setPillMenu(() => null))

  const scoped = scopeModels(supportedModels, prov, engine)
  const isLegacyModel = (m: SupportedModel): boolean => !!m.older || /·\s*Legacy\b/i.test(m.description)
  const current = scoped.filter((m) => !isLegacyModel(m))
  const legacy = scoped.filter(isLegacyModel)
  const selectedIsLegacy = legacy.some((m) => m.value === model)
  const olderOpen = showOlder || selectedIsLegacy

  const usableProviders = engine !== 'claude' ? [] : providers.filter((p) => !providerSegmentReason(p))

  const renderRow = (m: SupportedModel) => {
    const title = rowTitle(m, engine, supportedModels)
    const isCurrent = m.value === model
    return (
      <div key={m.value}>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={isCurrent}
          className={`model-option${isCurrent ? ' selected' : ''}`}
          onClick={() => pick(m.value)}
          data-tip={m.description}
        >
          <span className="model-name">{title}</span>
          {isCurrent && <Check className="tick" />}
          <span className="model-win">{modelWindowLabel(m)}</span>
        </button>
        {armed === m.value && (
          <div className="switch-offer" role="note">
            <span className="msg">
              Switching to {title} starts a fresh cache, so your next send re-writes{' '}
              <b>~{fmtBurn(contextTokens)} tokens</b> cold.
            </span>
            <div className="offer-acts">
              <button
                type="button"
                className="offer-act"
                disabled={running}
                data-tip={running ? 'Turn still running' : undefined}
                onClick={async () => {
                  log('model', { value: m.value, compactFirst: true })
                  setPillMenu(() => null)
                  const { activeId, compact } = useStore.getState()
                  if (activeId) await compact(activeId)
                  setModel(m.value)
                }}
              >
                Compact, then switch
              </button>
              <button
                type="button"
                className="offer-act"
                autoFocus
                onClick={() => {
                  setModel(m.value)
                  setPillMenu(() => null)
                }}
              >
                Switch now<span className="key">{keyText({ key: 'Enter' })}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="pill-wrapper">
      <button
        ref={triggerRef}
        type="button"
        className="pill model"
        data-tip="Model"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          onTrigger(e)
          setPillMenu((m) => (m === 'model' ? null : 'model'))
        }}
      >
        {modelShortLabel(model, supportedModels)}
        <FastMark />
      </button>
      {open &&
        style &&
        createPortal(
          <div
            ref={menuRef}
            className="pill-dropdown model-dropdown"
            role="menu"
            aria-label="Model"
            style={style}
            onKeyDown={onKeyDown}
          >
            {supportedModels.length === 0 && (
              <div className="model-empty">Loading models…</div>
            )}
            <EngineEmptyRow
              engine={engine}
              scoped={scoped.length}
              total={supportedModels.length}
              closeMenu={() => setPillMenu(() => null)}
            />
            {current.map(renderRow)}
            {legacy.length > 0 && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={`older-toggle${olderOpen ? ' open' : ''}`}
                  aria-expanded={olderOpen}
                  disabled={selectedIsLegacy}
                  data-tip={selectedIsLegacy ? 'Session uses an older model' : undefined}
                  onClick={() => setShowOlder((v) => !v)}
                >
                  Older models
                  <span className="older-cv" aria-hidden="true">
                    ▸
                  </span>
                </button>
                {olderOpen && legacy.map(renderRow)}
              </>
            )}
            <FastSwitch />
            {usableProviders.length > 0 && <ProviderBar providers={providers} prov={prov} switchProv={switchProv} />}
          </div>,
          document.body
        )}
      <OutputStyleMenu open={pillMenu === 'style'} anchor={triggerRef} close={() => setPillMenu(() => null)} />
      <CodeReviewMenu open={pillMenu === 'review'} anchor={triggerRef} close={() => setPillMenu(() => null)} />
    </div>
  )
}

export function ModelEffortPills({
  pillMenu,
  setPillMenu
}: {
  pillMenu: PillMenu
  setPillMenu: (fn: (m: PillMenu) => PillMenu) => void
}) {
  const engine = useStore(pillEngine)
  return (
    <span className="pill-grp">
      <ModelPill pillMenu={pillMenu} setPillMenu={setPillMenu} />
      {rungsFor(engine).length > 0 && <EffortPill pillMenu={pillMenu} setPillMenu={setPillMenu} />}
    </span>
  )
}
