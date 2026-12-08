// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FailureKind } from '@shared/protocol'
import { subscriptionPastDue } from '@shared/sign-in-title'

const AUTH_ERR_RE =
  /authentication[_ ](?:error|failed)|invalid authentication credentials|invalid api key|oauth (?:token has expired|session expired)|please run\s+\/login|api error:\s*401/i

const OVERLOAD_ERR_RE =
  /overloaded_error|rate_limit_error|api error:\s*(429|500|502|503|529)|"status":\s*(429|529|503)/i

const CONTEXT_ERR_RE = /prompt is too long|context (window|length)|too many tokens|exceed.{0,20}context/i

const BILLING_ERR_RE = /credit balance is too low/i

export function isAuthError(text: string | undefined | null): boolean {
  return !!text && AUTH_ERR_RE.test(text)
}

export const isContextError = (message: string): boolean => CONTEXT_ERR_RE.test(message)

const UNRECOGNIZED_MODEL_RE = /\[claude-code:unrecognized_model\]/

const REFUSAL_ERR_RE = /can[’']t respond to this message|or change your model/i

export function claudeFailure(message: string, around = ''): FailureKind {
  const all = `${message}\n${around}`
  if (BILLING_ERR_RE.test(message) || subscriptionPastDue(message)) return 'billing'
  if (AUTH_ERR_RE.test(all)) return 'auth'
  if (UNRECOGNIZED_MODEL_RE.test(all)) return 'model'
  if (REFUSAL_ERR_RE.test(message)) return 'refusal'
  if (OVERLOAD_ERR_RE.test(all)) return 'overload'
  return isContextError(message) ? 'context' : 'other'
}
