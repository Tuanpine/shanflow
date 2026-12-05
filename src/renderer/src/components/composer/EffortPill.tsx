// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../../store'
import type { ThinkingMode } from '@shared/protocol'
import { useDropdown } from './useDropdown'
import { useOptionCascade } from './useOptionCascade'
import type { PillMenu } from './pill-menu'
import { trace } from '../lib/trace'
import { Dot, FactGap } from '../lib/FactDot'
import { focusComposer } from '../lib/composerRecovery'
import { isComposing, pickDigit } from '../lib/keyboard'
import { claim } from '../lib/menu-nav'
import { listedModel, modelShortLabel } from '../lib/model-label'
import { isNewCodexView, pillEngine, pillModel } from './engine-models'
import { availableRungs, effortPillLabel, isWorkflowTier, rungGated, rungGateReason, rungsFor, shownRungIdx, tierCopy } from './effort-rungs'

export { availableRungs, effortPillLabel, isWorkflowTier, RUNGS, rungGated, rungGateReason, shownRungIdx, type EffortRung } from './effort-rungs'

const log = trace('composer')

const RUNG_STEPS: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i) => i + 1,
  ArrowUp: (i) => i + 1,
  ArrowLeft: (i) => i - 1,
  ArrowDown: (i) => i - 1,
  Home: () => 0,
  End: (_, n) => n - 1
}

function sliderKey(e: KeyboardEvent, at: number, n: number): number | null | undefined {
  if (e.defaultPrevented || isComposing(e)) return undefined
  if (e.key === 'Escape' || e.key === 'Enter') return null
  const digit = pickDigit(e)
  if (digit) return digit <= n ? digit - 1 : undefined
  const step = RUNG_STEPS[e.key]
  return step ? Math.max(0, Math.min(n - 1, step(at, n))) : undefined
}

export function EffortPill({
  pillMenu,
  setPillMenu
}: {
  pillMenu: PillMenu
  setPillMenu: (fn: (m: PillMenu) => PillMenu) => void
}) {
  const supportedModels = useStore((s) => s.supportedModels)
  const model = listedModel(useStore(pillModel), supportedModels)
  const engine = useStore(pillEngine)
  const newCodex = useStore(isNewCodexView)
  const thinking = useStore((s) => s.effectiveOptions(s.activeId, isNewCodexView(s) ? 'codex' : undefined).thinking)
  const { setOption, scope } = useOptionCascade()
  const sliderRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const info = supportedModels.find((m) => m.value === model)
  const activeLevels = info?.supportedEffortLevels
  const noEffort = !!info && !info.supportsEffort
  const rungs = availableRungs(activeLevels, engine)
  const rungIdx = shownRungIdx(thinking, rungs, engine)
  const shown = rungs[rungIdx]!
  const workflows = isWorkflowTier(shown.value) && !noEffort
  const tier = tierCopy(engine)

  const setThinking = (t: ThinkingMode) => {
    log('effort', { value: t, scope: newCodex ? 'new-codex' : scope() })
    setOption(newCodex ? { codexThinking: t } : { thinking: t })
  }

  const setFromX = (clientX: number) => {
    const el = sliderRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    if (r.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    setThinking(rungs[Math.round(ratio * (rungs.length - 1))]!.value)
  }
  const onSliderKey = (e: KeyboardEvent): void => {
    const to = sliderKey(e, rungIdx, rungs.length)
    if (to === undefined) return
    claim(e)
    if (to !== null && to !== rungIdx) setThinking(rungs[to]!.value)
    if (to === null || pickDigit(e)) {
      setPillMenu(() => null)
      focusComposer()
    }
  }

  const open = pillMenu === 'effort' && !noEffort
  const { triggerRef, style } = useDropdown(open, 300)
  const placed = !!style
  useEffect(() => {
    if (open && placed) sliderRef.current?.focus()
  }, [open, placed])
  const rungLabel = shown.label
  const pct = (rungIdx / Math.max(1, rungs.length - 1)) * 100
  const sliderTitle = [
    'Effort',
    ...rungsFor(engine)
      .filter((r) => rungGated(r.value, activeLevels, engine))
      .map((r) => rungGateReason(r.value, engine))
  ].join('\n')
  const pillTitle = noEffort
    ? `No effort for ${modelShortLabel(model, supportedModels)}`
    : 'Effort'

  return (
    <div className="pill-wrapper">
      <button
        ref={triggerRef}
        type="button"
        className={`pill effort${workflows ? ' hot' : ''}`}
        data-tip={pillTitle}
        disabled={noEffort}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setPillMenu((m) => (m === 'effort' ? null : 'effort'))}
      >
        {effortPillLabel(thinking, engine)}
      </button>
      {open &&
        style &&
        createPortal(
          <div className="pill-dropdown effort-dropdown" role="dialog" aria-label="Effort" style={style}>
            <div className="model-effort">
              <div className="effort-header">
                <span className="effort-title">Effort</span>
                <b className="effort-level">{rungLabel}</b>
                {workflows && tier.mark && (
                  <span className="effort-wf-on">
                    <Dot />
                    <FactGap />
                    {tier.mark.replace(/^· /, '')}
                  </span>
                )}
              </div>
              <div
                ref={sliderRef}
                className={`effort-slider${workflows ? ' wf-tier' : ''}`}
                role="slider"
                tabIndex={0}
                aria-label="Effort"
                aria-valuemin={1}
                aria-valuemax={rungs.length}
                aria-valuenow={rungIdx + 1}
                aria-valuetext={rungLabel}
                data-tip={sliderTitle}
                onPointerDown={(e) => {
                  dragging.current = true
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId)
                  } catch {
                  }
                  setFromX(e.clientX)
                }}
                onPointerMove={(e) => {
                  if (dragging.current) setFromX(e.clientX)
                }}
                onPointerUp={() => {
                  dragging.current = false
                }}
                onPointerCancel={() => {
                  dragging.current = false
                }}
                onKeyDown={onSliderKey}
              >
                {}
                <i className="effort-fill" style={{ width: `calc(${pct}% + 11px)` }} />
                {rungs.map((r, i) => (
                  <i
                    key={r.value}
                    className={`effort-tick${isWorkflowTier(r.value) ? ' wf' : ''}`}
                    style={{ left: `${(i / Math.max(1, rungs.length - 1)) * 100}%` }}
                  />
                ))}
                <i className="effort-thumb" style={{ left: `${pct}%` }} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
