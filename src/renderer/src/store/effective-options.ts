// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, SessionOptions } from '@shared/protocol'
import { newViewOptions, resolveSessionOptions } from '@shared/options'
import { sessionEngine } from '@shared/engines'
import type { State } from './types'

type OptionsMemo = { key: readonly unknown[]; value: SessionOptions }
const OPTIONS_MEMO_MAX = 64
const optionsMemo = new Map<string, OptionsMemo>()

function resolveEffective(s: State, sessionId: string | null, engine: AgentEngine | undefined): SessionOptions {
  const appDefault = {
    model: s.model,
    permissionMode: s.permissionMode,
    thinking: s.thinking,
    autoCompactIdle: s.autoCompactIdle,
    autoCompactCeiling: s.autoCompactCeiling,
    thinkingDisplay: s.thinkingDisplay,
    codexModel: s.codexModel,
    codexThinking: s.codexThinking,
    antigravityModel: s.antigravityModel,
    antigravityThinking: s.antigravityThinking,
    outputStyle: s.outputStyle || undefined
  }
  const session = sessionId ? s.sessions.find((x) => x.id === sessionId) : undefined
  const projectId = session?.projectId ?? s.selectedProjectId ?? undefined
  const project = projectId ? s.projects.find((p) => p.id === projectId) : undefined
  const resolved = resolveSessionOptions(session ? sessionEngine(session) : (engine ?? 'claude'), {
    app: appDefault,
    project: project?.settings,
    session: sessionId ? session?.options : newViewOptions(engine ?? 'claude', s.newOpts)
  })
  const overlay = sessionId ? s.ephemeralEffort[sessionId] : undefined
  return overlay ? { ...resolved, thinking: overlay } : resolved
}

export function effectiveOptions(s: State, sessionId: string | null, engine: AgentEngine | undefined): SessionOptions {
  const key = [
    sessionId,
    s.sessions,
    s.projects,
    s.selectedProjectId,
    s.model,
    s.permissionMode,
    s.thinking,
    s.autoCompactIdle,
    s.autoCompactCeiling,
    s.thinkingDisplay,
    s.ephemeralEffort,
    s.codexModel,
    s.codexThinking,
    s.antigravityModel,
    s.antigravityThinking,
    s.outputStyle,
    s.newOpts
  ]
  const cacheKey = `${sessionId ?? ''}|${engine ?? ''}`
  const cached = optionsMemo.get(cacheKey)
  if (cached && cached.key.every((k, i) => k === key[i])) return cached.value
  const value = resolveEffective(s, sessionId, engine)
  if (!optionsMemo.has(cacheKey) && optionsMemo.size >= OPTIONS_MEMO_MAX) {
    const oldest = optionsMemo.keys().next().value
    if (oldest !== undefined) optionsMemo.delete(oldest)
  }
  optionsMemo.set(cacheKey, { key, value })
  return value
}
