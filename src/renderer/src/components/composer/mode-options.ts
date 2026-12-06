// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, PermissionMode } from '@shared/protocol'
import { capsOf, planAllowed } from '@shared/engines'

export interface ModeMarker {
  label: string
  tip: string
}

export interface ModeOption {
  value: PermissionMode
  label: string
  short: string
  desc: string
  danger?: boolean
  marker?: ModeMarker
}

export const MODES: ModeOption[] = [
  { value: 'plan', label: 'Plan mode', short: 'Plan', desc: 'touches nothing until you approve its plan' },
  { value: 'default', label: 'Ask permissions', short: 'Ask', desc: 'asks before every action' },
  {
    value: 'acceptEdits',
    label: 'Accept edits',
    short: 'Accept edits',
    desc: 'edits proceed; everything else still asks'
  },
  {
    value: 'auto',
    label: 'Auto',
    short: 'Auto',
    desc: 'routine requests auto-approve; risky ones still ask'
  },
  {
    value: 'bypass',
    label: 'Bypass permissions',
    short: 'Bypass',
    desc: 'prompts for nothing.',
    danger: true
  }
]

const CODEX_DESC: Partial<Record<PermissionMode, string>> = {
  default: 'Read-only — edits and anything outside the sandbox ask',
  acceptEdits: 'Edits and commands here proceed; the rest still asks',
  auto: 'Codex’s reviewer approves or blocks risky calls — nothing asks you',
  bypass: 'Prompts for nothing'
}

const UNSANDBOXED: ModeMarker = {
  label: 'Unsandboxed',
  tip: 'No sandbox: full file and network access'
}

const CODEX_MODES: ModeOption[] = MODES.filter((m) => m.value !== 'plan').map((m) => ({
  ...m,
  desc: CODEX_DESC[m.value] ?? m.desc,
  ...(m.value === 'bypass' ? { marker: UNSANDBOXED } : {})
}))

const AGY_DESC: Partial<Record<PermissionMode, string>> = {
  auto: 'Edits, commands and web proceed; other tools still ask'
}

const AGY_MODES: ModeOption[] = MODES.map((m) => ({ ...m, desc: AGY_DESC[m.value] ?? m.desc }))

const ENGINE_MODES: Record<AgentEngine, ModeOption[]> = { claude: MODES, codex: CODEX_MODES, antigravity: AGY_MODES }

export function modesFor(engine: AgentEngine): ModeOption[] {
  const own = capsOf(engine).modes
  return ENGINE_MODES[engine].filter((m) => own.includes(m.value))
}

export function appliesNextTurn(engine: AgentEngine, from: PermissionMode, to: PermissionMode): boolean {
  return from !== to && !capsOf(engine).liveMode
}

export const NEXT_TURN: ModeMarker = { label: 'Next turn', tip: 'Applies next turn' }

export const REVIEW_LOCK_TEACH = 'Review session is read-only'

export function shownMode(engine: AgentEngine, mode: PermissionMode): PermissionMode {
  return mode === 'plan' && !planAllowed(engine) ? 'default' : mode
}
