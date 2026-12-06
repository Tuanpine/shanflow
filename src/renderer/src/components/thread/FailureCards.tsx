// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { CODEX_DEFAULT_MODEL } from '@shared/codex'
import { DEFAULT_MODEL, modelLabelFromRaw, type AgentEngine, type ModelId } from '@shared/protocol'
import { useStore } from '../../store'
import { liveSignInCard } from '../../store/sign-in-state'
import { DcRecord, DecisionCard } from './gates/DecisionCard'
import { EngineSaid, useRetry } from './SignInCard'
import { useThreadEngine, useThreadSession } from './thread-engine'

type SwitchFailure = 'refusal' | 'model'

export function refusalTitle(message: string): string {
  const named = /^(?:API Error:\s*)?(.{1,40}?)\s+(?:can[’']t|cannot) respond/i.exec(message)?.[1]
  return `${named ?? 'The model'} declined this request`
}

const MODEL_GONE: Record<AgentEngine, string> = {
  claude: 'This model isn’t available in this version of Claude Code',
  codex: 'This model isn’t available with your ChatGPT account',
  antigravity: 'This model isn’t available with your Google account'
}

export function otherModel(engine: AgentEngine, failure: SwitchFailure, current: ModelId): ModelId {
  if (engine === 'codex') return CODEX_DEFAULT_MODEL
  if (failure === 'model') return DEFAULT_MODEL
  return /opus|default/.test(current) ? 'sonnet' : 'opus'
}

const modelName = (m: ModelId): string =>
  m === CODEX_DEFAULT_MODEL ? 'the Codex default' : m === DEFAULT_MODEL ? 'the default model' : modelLabelFromRaw(m)

export function ModelSwitchCard({ id, failure, message }: { id: string; failure: SwitchFailure; message: string }) {
  const sessionId = useThreadSession()
  const engine = useThreadEngine()
  const live = useStore((s) => liveSignInCard(s.threads[sessionId], undefined, failure) === id)
  const current = useStore((s) => s.effectiveOptions(sessionId).model)
  const setSessionOption = useStore((s) => s.setSessionOption)
  const retry = useRetry(sessionId)
  const title = failure === 'refusal' ? refusalTitle(message) : MODEL_GONE[engine]
  if (!live) return <DcRecord kind="stop">{title}</DcRecord>
  const other = otherModel(engine, failure, current)
  const switchTo = other !== current && retry
  return (
    <DecisionCard className="signin-card">
      <EngineSaid kind="stop" message={message}>
        {title}
      </EngineSaid>
      <div className="dc-acts">
        {switchTo && (
          <button
            type="button"
            className="dc-btn primary"
            data-tip="Switch this session’s model and send it again"
            onClick={() => {
              setSessionOption(sessionId, { model: other })
              retry()
            }}
          >
            Retry with {modelName(other)}
          </button>
        )}
        {retry && (
          <button type="button" className={`dc-btn${switchTo ? '' : ' primary'}`} data-tip="Send it again" onClick={retry}>
            Retry
          </button>
        )}
      </div>
    </DecisionCard>
  )
}

const ENGINE_ENDED: Record<AgentEngine, string> = {
  claude: 'Claude Code stopped before it replied',
  codex: 'Codex stopped before it replied',
  antigravity: 'Antigravity stopped before it replied'
}

export function EngineFailureCard({ id, message }: { id: string; message: string }) {
  const sessionId = useThreadSession()
  const engine = useThreadEngine()
  const live = useStore((s) => liveSignInCard(s.threads[sessionId], undefined, 'engine') === id)
  const retry = useRetry(sessionId)
  const title = ENGINE_ENDED[engine]
  if (!live) return <DcRecord kind="closed">{title}</DcRecord>
  return (
    <DecisionCard className="signin-card">
      <EngineSaid kind="closed" message={message}>
        {title}
      </EngineSaid>
      {retry && (
        <div className="dc-acts">
          <button type="button" className="dc-btn primary" data-tip="Send it again" onClick={retry}>
            Retry
          </button>
        </div>
      )}
    </DecisionCard>
  )
}
