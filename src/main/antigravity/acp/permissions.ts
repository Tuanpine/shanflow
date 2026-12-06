// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionMode } from '@shared/protocol'
import type { StartTurnParams } from '../../ports'
import { decide, type DecideCtx } from '../approvals'
import type { ToolDecideParams, ToolRef } from '../step-types'
import type { AcpPayload } from './acp-step'
import type { AgyProfile } from './agy-profile'
import { diffOf, toolNameOf, toolRefOf } from './tool-map'
import type {
  PermissionOption,
  PermissionOptionKind,
  PermissionOutcome,
  PermissionRequest,
  ToolCallFields
} from './wire/types'

export type Verdict = 'allow' | 'deny' | 'cancelled'

export const CANCELLED: PermissionOutcome = { outcome: 'cancelled' }

const WANTED: Record<Exclude<Verdict, 'cancelled'>, PermissionOptionKind> = { allow: 'allow_once', deny: 'reject_once' }

export function outcomeFor(options: readonly PermissionOption[], verdict: Verdict): PermissionOutcome {
  if (verdict === 'cancelled') return CANCELLED
  const option = options.find((o) => o.kind === WANTED[verdict])
  return option ? { outcome: 'selected', optionId: option.optionId } : CANCELLED
}

export function payloadOf(known: AcpPayload | undefined, call: { toolCallId: string } & ToolCallFields): AcpPayload {
  const title = call.title ?? known?.title ?? ''
  const rawInput = call.rawInput ?? known?.rawInput
  return {
    toolCallId: call.toolCallId,
    kind: call.kind ?? known?.kind ?? 'other',
    title,
    name: toolNameOf(title, rawInput),
    rawInput,
    content: call.content ?? known?.content ?? [],
    locations: call.locations ?? known?.locations ?? [],
    status: call.status ?? known?.status ?? 'pending'
  }
}

export function decideTool(p: AcpPayload, toolNames: AgyProfile['toolNames']): ToolRef {
  const tool = toolRefOf(p, toolNames)
  if (tool.serverName) return tool
  const destination = p.locations[1]?.path
  if (tool.name === 'move_file' && destination) return { ...tool, args: { ...tool.args, destination } }
  const diff = diffOf(p.content)
  if (tool.name !== 'edit_file' || !diff) return tool
  const args = diff.oldText == null ? { ...tool.args, CodeContent: diff.newText } : { ...tool.args, TargetContent: diff.oldText, ReplacementContent: diff.newText }
  return { ...tool, name: diff.oldText == null ? 'create_file' : 'edit_file', args }
}

export interface PermissionHost {
  readonly sessionId: string
  readonly turnId: string
  readonly cwd: string
  readonly roots: readonly string[]
  readonly toolNames: AgyProfile['toolNames']
  readonly signal: AbortSignal
  mode(): PermissionMode
  requestPermission: StartTurnParams['requestPermission']
  known(toolCallId: string): AcpPayload | undefined
  itemIdOf(toolCallId: string): string | undefined
  denied(call: { toolCallId: string } & ToolCallFields): void
}

export class AcpPermissions {
  public constructor(private readonly host: PermissionHost) {}

  public async answer(req: PermissionRequest, signal: AbortSignal): Promise<PermissionOutcome> {
    const stop = AbortSignal.any([signal, this.host.signal])
    if (stop.aborted) return CANCELLED
    const p = this.paramsOf(req)
    const verdict = await this.verdict(p, this.ctxOf(p), stop)
    if (stop.aborted || verdict === 'cancelled') return CANCELLED
    if (verdict === 'deny') this.host.denied(req.toolCall)
    return outcomeFor(req.options, verdict)
  }

  private paramsOf(req: PermissionRequest): ToolDecideParams {
    const { sessionId, turnId, toolNames } = this.host
    const payload = payloadOf(this.host.known(req.toolCall.toolCallId), req.toolCall)
    return { sessionId, turnId, stepId: payload.toolCallId, tool: decideTool(payload, toolNames) }
  }

  private async verdict(p: ToolDecideParams, ctx: DecideCtx, signal: AbortSignal): Promise<Verdict> {
    const d = decide(p, ctx)
    if (d.kind === 'answer') return d.answer.allow ? 'allow' : 'deny'
    const outcome = await this.host.requestPermission({ ...d.request, signal })
    if (outcome.cancelled) return 'cancelled'
    return outcome.decision === 'allow' ? 'allow' : 'deny'
  }

  private ctxOf(p: ToolDecideParams): DecideCtx {
    const { host } = this
    return {
      mode: host.mode(),
      cwd: host.cwd,
      roots: host.roots,
      toolUseId: host.itemIdOf(p.stepId) ?? p.stepId
    }
  }
}
