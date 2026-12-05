// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionRequest, RemoteSyncLink, Session, SessionStatus } from '@shared/protocol'
import { sessionRoot } from '@shared/protocol'
import type { BridgeAttachParams, BridgePermissionMirror, Ports, RemoteBridgePort } from '../../ports'

const BRIDGE_STATE: Record<SessionStatus, 'running' | 'idle' | 'requires_action'> = {
  running: 'running',
  'awaiting-input': 'requires_action',
  'awaiting-permission': 'requires_action',
  idle: 'idle',
  stopped: 'idle',
  error: 'idle'
}

export function bridgeState(status: SessionStatus): 'running' | 'idle' | 'requires_action' {
  return BRIDGE_STATE[status]
}

export function gateMirror(request: PermissionRequest): BridgePermissionMirror {
  return {
    requestId: request.id,
    toolName: request.toolName,
    displayToolName: request.toolName,
    actionDescription: request.summary,
    input: inputOf(request)
  }
}

function inputOf(request: PermissionRequest): Record<string, unknown> {
  const input = request.input
  return typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {}
}

export interface ReconcileContext {
  readonly bridge: RemoteBridgePort
  readonly sessionId: string
  readonly running: boolean
  readonly openGates: ReadonlyArray<PermissionRequest>
}

export function reconcileMirror(ctx: ReconcileContext): void {
  const { bridge, sessionId } = ctx
  if (!ctx.running) bridge.sendResult(sessionId)
  bridge.reportState(sessionId, ctx.running ? 'running' : 'idle')
  for (const gate of ctx.openGates) bridge.mirrorPermission(sessionId, gateMirror(gate))
}

export interface BackfillContext {
  readonly bridge: RemoteBridgePort
  readonly session: Session
  readonly transcripts: Pick<Ports['transcripts'], 'replayFrames' | 'replayPromptFrames'>
  readonly running: boolean
  readonly openGates: ReadonlyArray<PermissionRequest>
}

export function backfillMirror(ctx: BackfillContext, params: BridgeAttachParams): void {
  const { bridge, session } = ctx
  const branch = params.gitContext?.branch
  bridge.reportMetadata(session.id, { dir: sessionRoot(session), ...(branch !== undefined ? { branch } : {}) })
  mirrorHistory(ctx, params.resume)
  reconcileMirror({ bridge, sessionId: session.id, running: ctx.running, openGates: ctx.openGates })
}

function mirrorHistory({ bridge, session, transcripts }: BackfillContext, resume?: RemoteSyncLink): void {
  if (session.agentSessionId === undefined) return
  const root = sessionRoot(session)
  if (resume) {
    bridge.guardResume(session.id, transcripts.replayPromptFrames(root, session.agentSessionId))
    return
  }
  const frames = transcripts.replayFrames(root, session.agentSessionId)
  if (frames.length > 0) bridge.replayHistory(session.id, frames)
}
