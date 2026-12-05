// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { AgentEngine, RunWhy, ScheduleView } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { formatClock } from '@shared/schedule-time'
import { useStore } from '../../store'
import { ENGINE_MARK } from '../icons'
import { Switch } from '../settings/controls'
import { isComposing } from '../lib/keyboard'
import { pressed } from '../../toolwindows/toolKeys'
import { keyTip } from '../lib/chords'
import { modelShortLabel } from '../lib/model-label'
import { modesFor } from '../composer/mode-options'
import type { MenuPos } from '../sidebar/RailMenu'
import { BackMark, KebabMark } from './marks'
import { RunsTable } from './RunsTable'
import { ScheduleMenu, menuUnder } from './ScheduleMenu'
import { focusLost, focusRowOnMount } from './focus'
import { isRepeat, scheduleName, targetSession, useClock, useRunFacts, useScheduleActions, whenSummary } from './schedule-actions'
import { nextRunWords } from './when-words'
import { FactDot } from '../lib/FactDot'

const OVERLAY = '.exit-scrim, .modal-overlay, [aria-modal="true"], .rail-menu'

function overlayOpen(): boolean {
  const s = useStore.getState()
  return !!(s.commandPalette || s.settingsOpen || s.searchOverlay || s.mcpOpen || s.quitSheet || s.glance) || !!document.querySelector(OVERLAY)
}

function useBackKeys(back: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const esc = e.key === 'Escape' && !e.ctrlKey && !e.metaKey
      if (!(esc || pressed('browserBack', e)) || e.defaultPrevented || isComposing(e) || overlayOpen()) return
      if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]')) return
      e.preventDefault()
      back()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [back])
}

function Facts({ task, now }: { task: ScheduleView; now: number }) {
  const project = useStore((s) => s.projects.find((p) => p.id === task.projectId)?.name)
  const models = useStore((s) => s.supportedModels)
  const sid = targetSession(task.target)
  const session = useStore((s) => (sid ? s.sessions.find((x) => x.id === sid) : undefined))
  const engine: AgentEngine = task.engine ?? 'claude'
  const Mark = ENGINE_MARK[engine]
  const mode = modesFor(engine).find((m) => m.value === task.permissionMode)?.short
  const parts = [whenSummary(task, now), isRepeat(task) ? `in ${session?.title ?? 'a session'}` : project]
  return (
    <div className="tk-meta">
      {parts.filter(Boolean).map((p, i) => (
        <span key={i} className="fact">
          {p}
        </span>
      ))}
      {task.model && (
        <span className="fact" data-tip={ENGINE_NAME[engine]}>
          <Mark className="em" aria-hidden="true" />
          {modelShortLabel(task.model, models)}
        </span>
      )}
      {mode && <span className="fact">{mode}</span>}
    </div>
  )
}

function heldWords(held: RunWhy | undefined): string | undefined {
  if (held?.kind === 'signed-out') return `waits for ${ENGINE_NAME[held.engine]} sign-in`
  if (held?.kind !== 'usage-limit') return undefined
  return held.resetsAt ? `waits for the reset at ${formatClock(held.resetsAt)}` : 'waits for the usage reset'
}

function NextLine({ task, now }: { task: ScheduleView; now: number }) {
  if (task.nextFireAt === null) return null
  const held = heldWords(task.held)
  return (
    <div className="tk-next" data-tip={held ? 'Runs wait until then' : undefined}>
      Next run {nextRunWords(task.nextFireAt, now)}
      {held && (
        <>
          <FactDot />
          {held}
        </>
      )}
    </div>
  )
}

export function TaskPage({ task, onDelete }: { task: ScheduleView; onDelete: (view: ScheduleView) => void }) {
  const openSchedules = useStore((s) => s.openSchedules)
  const setEnabled = useStore((s) => s.setScheduleEnabled)
  const act = useScheduleActions()
  const facts = useRunFacts(task)
  const now = useClock()
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const more = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (focusLost()) backButton.current?.focus()
  }, [task.id])
  const back = (): void => {
    focusRowOnMount(task.id)
    openSchedules(null)
  }
  useBackKeys(back)
  const name = scheduleName(task)
  return (
    <>
      <button ref={backButton} type="button" className="tk-back" onClick={back} data-tip="Back" {...keyTip('browserBack')}>
        <BackMark />
        Scheduled
      </button>
      <div className="tk-head">
        <h1 data-tip={name}>{name}</h1>
        <span className="sp" />
        <span className="on-lbl">
          {task.enabled ? 'On' : 'Paused'}
          <Switch on={task.enabled} onChange={(on) => void setEnabled(task.id, on)} ariaLabel={`${name} is ${task.enabled ? 'on' : 'paused'}`} />
        </span>
        {!isRepeat(task) && (
          <button type="button" className="btn" onClick={() => act.runNow(task)}>
            {task.running ? 'Open run' : 'Run now'}
          </button>
        )}
        <button type="button" className="btn" onClick={() => act.edit(task)}>
          Edit
        </button>
        <button
          ref={more}
          type="button"
          className="btn icob"
          aria-label="More"
          data-tip="More"
          aria-haspopup="menu"
          aria-expanded={!!menu}
          onClick={(e) => setMenu(menu ? null : menuUnder(e.currentTarget))}
        >
          <KebabMark />
        </button>
      </div>
      <Facts task={task} now={now} />
      <NextLine task={task} now={now} />
      <div className="tk-lbl">Prompt</div>
      <div className="tk-prompt">{task.prompt}</div>
      {task.runs.length > 0 && (
        <>
          <div className="tk-lbl">Runs</div>
          <RunsTable task={task} now={now} needTitle={facts.needTitle} />
        </>
      )}
      {menu && <ScheduleMenu view={task} pos={menu} page trigger={more} onClose={() => setMenu(null)} onDelete={() => onDelete(task)} />}
    </>
  )
}
