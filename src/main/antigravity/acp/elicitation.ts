// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentQuestion } from '@shared/protocol'
import type { QuestionAnchor, StartTurnParams } from '../../ports'
import type { ElicitationRequest, ElicitationResult } from './wire/types'

type AskUserInput = NonNullable<StartTurnParams['askUserInput']>

interface Field {
  key: string
  question: AgentQuestion
}

const FREE_KEY = 'answer'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function fieldOf(key: string, schema: unknown, message: string, place: 'only' | 'first' | 'rest'): Field {
  const spec = isRecord(schema) ? schema : {}
  const title = typeof spec.title === 'string' ? spec.title : ''
  const labels = Array.isArray(spec.enum) ? spec.enum.map(String) : []
  const question = place === 'only' ? message : place === 'first' ? `${message}\n${title || key}` : title || key
  return {
    key,
    question: { header: place === 'only' ? '' : title, question, options: labels.map((label) => ({ label })), multiSelect: false, allowOther: true }
  }
}

export function fieldsOf(req: Pick<ElicitationRequest, 'message' | 'requestedSchema'>): Field[] {
  const schema = isRecord(req.requestedSchema) ? req.requestedSchema : {}
  const props = isRecord(schema.properties) ? Object.entries(schema.properties) : []
  if (!props.length) return [fieldOf(FREE_KEY, {}, req.message, 'only')]
  return props.map(([key, spec], i) => fieldOf(key, spec, req.message, props.length === 1 ? 'only' : i === 0 ? 'first' : 'rest'))
}

export interface ElicitationDeps {
  askUserInput: AskUserInput | undefined
  signal: AbortSignal
  anchor: QuestionAnchor
  id: string
}

export async function answerElicitation(req: ElicitationRequest, deps: ElicitationDeps): Promise<ElicitationResult> {
  if (!deps.askUserInput) return { action: 'decline' }
  const fields = fieldsOf(req)
  const answers = await deps.askUserInput(
    fields.map((f) => f.question),
    questionToolUseId(deps.id),
    deps.signal,
    deps.anchor
  )
  if (!answers || deps.signal.aborted) return { action: 'cancel' }
  return { action: 'accept', content: Object.fromEntries(fields.map((f, i) => [f.key, (answers[i] ?? []).join('\n')])) }
}

export const questionToolUseId = (requestId: number | string): string => `q:${requestId}`
