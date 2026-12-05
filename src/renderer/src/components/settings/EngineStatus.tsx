// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { AgentEngine, ClaudeAccount, ClaudeAuthWithoutConnectors, EngineAuth, EngineState } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore } from '../../store'
import { claudeNeedsSetUp, claudeSignedOut } from '../../store/sign-in-state'
import { ENGINE_MARK } from '../icons/engine'
import { planShort } from '../engines/pay-line'

const PLAN_WORD: Record<string, string> = {
  pro: 'Claude Pro',
  max: 'Claude Max',
  team: 'Claude Team',
  enterprise: 'Claude Enterprise'
}

const AUTH_WORD: Partial<Record<ClaudeAuthWithoutConnectors, string>> = {
  'api-key': 'API key',
  bedrock: 'Amazon Bedrock',
  vertex: 'Google Vertex'
}

export function claudePlanLabel(c?: ClaudeAccount): string | undefined {
  const plan = c?.planName ?? (c?.plan && PLAN_WORD[c.plan.toLowerCase()])
  return plan || (c?.auth && AUTH_WORD[c.auth])
}

export const claudePlanShort = (c?: ClaudeAccount): string | undefined => claudePlanLabel(c)?.replace(/^Claude /, '')

const CODEX_WORD: Record<Exclude<EngineState, 'ready'>, string> = {
  'signed-out': 'Signed out',
  rejected: 'Signed out',
  missing: 'Not installed',
  unknown: 'Checking…',
  unsupported: 'Unsupported version',
  'cant-start': 'Can’t start'
}

export const codexWarns = (state: EngineState | undefined): boolean => state === 'signed-out' || state === 'rejected'

export const codexStateWord = (state: EngineState): string => (state === 'ready' ? 'Ready' : CODEX_WORD[state])

function codexStatus(auth: EngineAuth | undefined): { label?: string; warn: boolean } {
  const state = auth?.state ?? 'unknown'
  const label = state === 'ready' ? (planShort(auth) ?? 'Ready') : codexStateWord(state)
  return { label, warn: codexWarns(state) }
}

export function useEngineStatus(engine: AgentEngine): { label?: string | undefined; warn: boolean } {
  const signedOut = useStore(claudeSignedOut)
  const setUp = useStore(claudeNeedsSetUp)
  const claude = useStore((s) => s.account.claude)
  const codexAuth = useStore((s) => s.engineAuth.codex)
  if (engine === 'codex') return codexStatus(codexAuth)
  if (setUp) return { label: CODEX_WORD.missing, warn: false }
  return signedOut ? { label: 'Signed out', warn: true } : { label: claudePlanLabel(claude), warn: false }
}

export function useClaudeAccount(active: boolean): void {
  const refreshAccount = useStore((s) => s.refreshAccount)
  const supportedModels = useStore((s) => s.supportedModels)
  useEffect(() => {
    if (active) void refreshAccount()
  }, [active, refreshAccount, supportedModels])
}

export function EngStatus({ engine }: { engine: AgentEngine }) {
  const { label, warn } = useEngineStatus(engine)
  return (
    <span className="eng-st">
      {warn && <span className="nav-warn" />}
      {label}
    </span>
  )
}

export function EngineHead({ engine }: { engine: AgentEngine }) {
  const Mark = ENGINE_MARK[engine]
  return (
    <div className="eng-head">
      <Mark aria-hidden />
      <b>{ENGINE_NAME[engine]}</b>
      <EngStatus engine={engine} />
    </div>
  )
}
