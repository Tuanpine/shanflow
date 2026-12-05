// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FamilyRelation } from '@shared/protocol'
import type { AgentResolver } from './tool-format'
import { messageTitle } from './transcript/inject-frame'

const UNSENT = /^(Cancelled|Send cancelled|Failed|Cannot|Error|Only the main conversation|The message bus is not available)\b/

const nonBlank = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)

export const TRUSTED_NOTE = ' (Sent on trust — no confirm.)'

export function sendOutcome(text: string): string {
  return text.startsWith('Queued') ? 'queued' : UNSENT.test(text) ? 'not sent' : 'sent'
}

export const sentOnTrust = (text: string): boolean => text.endsWith(TRUSTED_NOTE)

export const FAMILY_NOTE: Record<FamilyRelation, string> = {
  child: ' (Sent to the session you started — no confirm.)',
  parent: ' (Sent to the session that started you — no confirm.)'
}

export function sentRelation(text: string): FamilyRelation | undefined {
  if (text.endsWith(FAMILY_NOTE.child)) return 'child'
  if (text.endsWith(FAMILY_NOTE.parent)) return 'parent'
  return undefined
}

export function messageParts(
  toolName: string,
  input: Record<string, unknown> | undefined,
  resolveAgent: AgentResolver = (id) => id
): { recipient?: string; headline?: string } {
  const i = input ?? {}
  const bus = toolName.includes('send_message_to_session')
  if (!bus && toolName !== 'SendMessage') return {}
  const to = nonBlank(bus ? i.target : i.to)?.trim()
  const headline = messageTitle(nonBlank(bus ? i.title : i.summary))
  return {
    ...(to !== undefined ? { recipient: bus ? to : resolveAgent(to) } : {}),
    ...(headline !== undefined ? { headline } : {})
  }
}
