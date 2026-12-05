// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'

interface FieldBase {
  key: string
  label: string
  description?: string
  required: boolean
}

export type ElicitationField =
  | (FieldBase & {
      kind: 'text'
      format?: 'email' | 'uri' | 'date' | 'date-time'
      minLength?: number
      maxLength?: number
      default?: string
    })
  | (FieldBase & { kind: 'number'; integer: boolean; minimum?: number; maximum?: number; default?: number })
  | (FieldBase & { kind: 'boolean'; default?: boolean })
  | (FieldBase & {
      kind: 'choice'
      options: { value: string; label: string }[]
      multiple: boolean
      default?: string | string[]
    })

export interface McpElicitation {
  requestId: string
  server: string
  message: string
  title?: string
  fields?: ElicitationField[]
  url?: string
}

export type ElicitationValue = string | number | boolean | string[]

export type ElicitationAnswer =
  | { action: 'accept'; content?: Record<string, ElicitationValue> }
  | { action: 'decline' }
  | { action: 'cancel' }

export type ElicitationEvent = BaseEvent & { type: 'elicitation.asked'; elicitation: McpElicitation }

export interface ElicitationApi {
  answerElicitation(requestId: string, answer: ElicitationAnswer): Promise<void>
}
