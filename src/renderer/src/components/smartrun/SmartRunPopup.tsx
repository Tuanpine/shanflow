// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { SmartRunView } from '@shared/protocol'
import { useStore } from '../../store'
import { overlayAbove } from '../../store/surface-ladder'
import { Close } from '../icons'
import { trace } from '../lib/trace'
import { isComposing } from '../lib/keyboard'
import { useModalFocus } from '../lib/overlay/useModalFocus'
import { keyText } from '../lib/chords'
import { ENTER } from '../lib/keyHint'
import { RenameableName } from '../lib/RenameableName'
import { FactDot, Facts } from '../lib/FactDot'
import { SmartRunMark } from './SmartRunsGroup'
import { RunSheet } from './RunSheet'
import { asksFirst, runDisabledReason, runVerb, stateWord, steerPlaceholder, stopRunTip } from './meta'
import { OpenMark } from './SmartRunRowView'
import { NarrativeBlock } from './AgentReply'

const log = trace('smartrun')

const SPLIT_KEY = 'smartRunSplit'
type Split = 'side' | 'stack'

const INTERACTIVE = 'button, summary, a, select, input, textarea, [contenteditable], [role=button]'

function enterRunsFrom(dialog: HTMLElement | null, focused: Element | null): boolean {
  if (!dialog || !focused) return false
  return focused === dialog || (dialog.contains(focused) && !focused.closest(INTERACTIVE))
}

export function SmartRunPopup(): React.JSX.Element | null {
  const runId = useStore((s) => s.smartRunPopup)
  const run = useStore((s) =>
    s.smartRunPopup
      ? Object.values(s.smartRuns)
          .flat()
          .find((r) => r.id === s.smartRunPopup)
      : undefined
  )
  if (!runId || !run) return null
  return <PopupBody run={run} />
}

function PopupBody({ run }: { run: SmartRunView }): React.JSX.Element {
  const openSmartRun = useStore((s) => s.openSmartRun)
  const openSmartRunConfirm = useStore((s) => s.openSmartRunConfirm)
  const updateSmartRun = useStore((s) => s.updateSmartRun)
  const runSmartRun = useStore((s) => s.runSmartRun)
  const [split, setSplit] = useState<Split>(() =>
    localStorage.getItem(SPLIT_KEY) === 'stack' ? 'stack' : 'side'
  )
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!dialogRef.current!.contains(document.activeElement)) dialogRef.current!.focus()
  }, [run.id])
  useModalFocus(dialogRef)

  const close = (): void => {
    log('popup.close', { runId: run.id })
    openSmartRun(null)
  }

  const fire = (): void => {
    if (asksFirst(run)) openSmartRunConfirm(run.id)
    else runSmartRun(run.id)
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      const s = useStore.getState()
      if (e.defaultPrevented || isComposing(e) || overlayAbove(s, 'smartRunPopup')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        log('popup.close', { runId: run.id, via: 'esc' })
        openSmartRun(null)
        return
      }
      if (e.key === 'Enter') {
        if (!enterRunsFrom(dialogRef.current, document.activeElement)) return
        const cur = Object.values(s.smartRuns)
          .flat()
          .find((r) => r.id === run.id)
        if (!cur || cur.status === 'running' || runDisabledReason(cur) != null) return
        e.preventDefault()
        log('popup.run', { runId: run.id, via: 'enter' })
        if (asksFirst(cur)) s.openSmartRunConfirm(run.id)
        else s.runSmartRun(run.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [run.id, openSmartRun])

  const pickSplit = (next: Split): void => {
    setSplit(next)
    localStorage.setItem(SPLIT_KEY, next)
  }

  const spark = run.awaitingInput
    ? ' stdin'
    : run.status === 'running'
      ? ' live'
      : run.status === 'analyzing'
        ? ' analyzing'
        : ''

  return (
    <div
      className="srun-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div
        ref={dialogRef}
        className={`srun ${split === 'side' ? 'split-side' : 'split-stack'}`}
        role="dialog"
        aria-label="Smart run"
        tabIndex={-1}
      >
        <div className="srun-head">
          <SmartRunMark className={`srun-headglyph${spark}`} />
          <RenameableName
            name={run.name}
            editTitle="Rename run"
            onCommit={(name) => updateSmartRun(run.id, { name })}
          />
          <PopupState run={run} />
          <span className="right">
            <PopupVerbs run={run} onFire={fire} />
            <span className="hd-fw" role="separator" aria-orientation="vertical" />
            <div className="seg srun-seg" role="group" aria-label="Split — the choice persists">
              <button
                className={split === 'side' ? 'active' : ''}
                aria-label="Side by side"
                data-tip="Side by side"
                onClick={() => pickSplit('side')}
              >
                ⇄
              </button>
              <button
                className={split === 'stack' ? 'active' : ''}
                aria-label="Stacked"
                data-tip="Stacked"
                onClick={() => pickSplit('stack')}
              >
                ⇅
              </button>
            </div>
            <button
              className="x"
              data-tip="Close"
              aria-label="Close — the run keeps going"
              onClick={close}
            >
              <Close />
            </button>
          </span>
        </div>
        <div className="srun-body">
          <AgentPane run={run} />
          <section className="pane run" aria-label="Run output">
            <RunSheet run={run} />
          </section>
        </div>
      </div>
    </div>
  )
}

function PopupState({ run }: { run: SmartRunView }): React.JSX.Element | null {
  const openRunAddress = useStore((s) => s.openRunAddress)
  const word = stateWord(run)
  if (!word) return null
  if (!word.address)
    return (
      <span className={`sr-state ${word.tone}`}>
        <Facts text={word.text} />
      </span>
    )
  const { host, url } = word.address
  return (
    <span className="sr-state ok">
      {word.text}
      <FactDot />
      <button className="sr-addr" data-tip={`Open ${host}`} onClick={() => openRunAddress(url)}>
        {host}
      </button>
    </span>
  )
}

function PopupVerbs({ run, onFire }: { run: SmartRunView; onFire: () => void }): React.JSX.Element {
  const stopSmartRun = useStore((s) => s.stopSmartRun)
  const restartSmartRun = useStore((s) => s.restartSmartRun)
  const openRunAddress = useStore((s) => s.openRunAddress)
  const reanalyzeSmartRun = useStore((s) => s.reanalyzeSmartRun)
  const reason = runDisabledReason(run)
  const settled = run.status !== 'running' && run.status !== 'analyzing'
  const service = run.status === 'running' ? run.service : undefined
  const verb = runVerb(run)
  return (
    <>
      {settled && run.steps.length > 0 && (
        <button className="btn primary" disabled={reason != null} data-tip={reason ?? undefined} onClick={onFire}>
          {verb === 'Run' && run.lastResult ? 'Run again' : verb} <span className="key">{keyText(ENTER)}</span>
        </button>
      )}
      {settled && (
        <button className="btn" onClick={() => reanalyzeSmartRun(run.id)}>
          Re-analyze
        </button>
      )}
      {service?.state === 'ready' && (
        <button className="btn" onClick={() => openRunAddress(service.url)}>
          <OpenMark />
          Open
        </button>
      )}
      {service && service.state !== 'starting' && (
        <button className="btn" data-tip="Stop, then start again" onClick={() => restartSmartRun(run.id)}>
          Restart
        </button>
      )}
      {!settled && (
        <button
          className="btn"
          data-tip={run.status === 'running' ? stopRunTip(run) : undefined}
          onClick={() => stopSmartRun(run.id)}
        >
          Stop
        </button>
      )}
    </>
  )
}

function AgentPane({ run }: { run: SmartRunView }): React.JSX.Element {
  const blocks = useStore((s) => s.smartRunNarrative[run.id])
  const steerSmartRun = useStore((s) => s.steerSmartRun)
  const answerSmartRun = useStore((s) => s.answerSmartRun)
  const updateSmartRun = useStore((s) => s.updateSmartRun)
  const [draft, setDraft] = useState('')
  const bodyRef = useRef<HTMLDivElement>(null)
  const steerRef = useRef<HTMLInputElement>(null)

  const list = blocks ?? []
  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [list])

  const send = (): void => {
    const text = draft.trim()
    if (!text) return
    if (run.awaitingInput) answerSmartRun(run.id, text)
    else if (!run.steps.length && run.status !== 'analyzing') updateSmartRun(run.id, { steps: [text] })
    else steerSmartRun(run.id, text)
    setDraft('')
  }

  return (
    <section className="pane agent" aria-label="Agent analysis">
      <div className="pane-head lbl">Agent</div>
      <div className="pane-body" ref={bodyRef}>
        {list.length === 0 &&
          (run.status === 'analyzing' ? (
            <div className="srun-narr dim">
              Reading the project — the analysis narrates here as it lands <span className="sdots">···</span>
            </div>
          ) : (
            <div className="srun-narr dim">
              No analysis recorded for this run — the contract is in the run sheet.
            </div>
          ))}
        {list.map((b, i) => (
          <NarrativeBlock
            key={i}
            block={b}
            run={run}
            onEscape={() => steerRef.current?.focus()}
          />
        ))}
      </div>
      <div className="steer">
        <svg viewBox="0 0 16 16" strokeWidth={1.5}>
          <path d="M3 13c0-5 3.5-8 10-8M10 2l3 3-3 3" />
        </svg>
        <input
          ref={steerRef}
          type="text"
          spellCheck={false}
          value={draft}
          placeholder={steerPlaceholder(run)}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (isComposing(e)) return
            if (e.key === 'Enter') {
              send()
              return
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              e.currentTarget.blur()
            }
          }}
        />
        <span className="key">{keyText(ENTER)}</span>
      </div>
    </section>
  )
}
