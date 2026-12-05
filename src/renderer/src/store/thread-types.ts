// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  ActionCard,
  AgentEngine,
  AgentQuestion,
  AutoDenialApproval,
  CarriedEntry,
  CompactFacts,
  ElicitationAnswer,
  FamilyRelation,
  FileChange,
  GateCancelReason,
  IdentifiedNote,
  McpElicitation,
  MessageProvenance,
  MsgCandidate,
  NestRecord,
  PermissionAutoDenial,
  PermissionDecision,
  PermissionRequest,
  PlanRecord,
  PlanStep,
  ProjectId,
  QuestionAnswer,
  ScheduleProposal,
  SendCheckIn,
  SentMark,
  StartProposal,
  StartRecord,
  TerminalOutputPart,
  TimelineGloss,
  TurnNotice,
  UserNest,
  WakeTask
} from '@shared/protocol'
import type { ComposerDoc } from './composer-types'

export type CompactMeta = CompactFacts

export type ThreadNotice =
  | TurnNotice
  | { kind: 'compact-failed'; error?: string | undefined }
  | { kind: 'compact-skipped' }
  | { kind: 'send-failed'; message: string }

export type ThreadItem =
  | {
      id: string
      role: 'user'
      text: string
      from?: MessageProvenance | undefined
      title?: string | undefined
      needsResponse?: boolean | undefined
      images?: string[] | undefined
      attachedFiles?: string[] | undefined
      pastedSizes?: Record<string, number> | undefined
      terminalOutput?: TerminalOutputPart[] | undefined
      at?: number | undefined
      steer?: 'steering' | 'folding' | undefined
      failed?: boolean | undefined
      steeredIn?: boolean | undefined
      checkpointUuid?: string | undefined
      promptId?: string | undefined
      doc?: ComposerDoc | undefined
      nest?: UserNest | undefined
      answer?: QuestionAnswer | undefined
    }
  | {
      id: string
      role: 'assistant'
      turnId: string
      text: string
      parentId?: string | undefined
      compact?: CompactMeta | undefined
      checkpointUuid?: string | undefined
      gloss?: TimelineGloss | undefined
    }
  | {
      id: string
      role: 'action'
      card: ActionCard
      output: string
      outputClipped?: true | undefined
      diff?: FileChange | undefined
      progressS?: number | undefined
      progressAt?: number | undefined
      summaryText?: string | undefined
      send?:
        | {
            sendId: string
            targetTitle: string
            queued: boolean
            at: number
            trusted?: boolean | undefined
            relation?: FamilyRelation | undefined
            declined?: boolean | undefined
          }
        | undefined
      sent?: SentMark | undefined
    }
  | {
      id: string
      role: 'notice'
      notice: ThreadNotice
      live?: true | undefined
      parentId?: string | undefined
      turnId?: string | undefined
      checkpointUuid?: string | undefined
      gloss?: TimelineGloss | undefined
    }
  | { id: string; role: 'wake'; tasks: WakeTask[]; at?: number | undefined }
  | { id: string; role: 'plan'; steps: PlanStep[] }
  | { id: string; role: 'planRecord'; record: PlanRecord }
  | {
      id: string
      role: 'thinking'
      text: string
      durationMs?: number | undefined
      parentId?: string | undefined
      tokens?: number | undefined
      streaming?: true | undefined
    }
  | {
      id: string
      role: 'permission'
      request: PermissionRequest
      status: 'pending' | 'allowed' | 'denied' | 'cancelled'
      decision?: PermissionDecision | undefined
      cancelReason?: GateCancelReason | undefined
    }
  | { id: string; role: 'denial'; denial: PermissionAutoDenial; approval?: 'sending' | AutoDenialApproval | undefined }
  | {
      id: string
      role: 'elicitation'
      elicitation: McpElicitation
      status: 'pending' | ElicitationAnswer['action'] | 'cancelled'
      cancelReason?: GateCancelReason | undefined
      settledAt?: number | undefined
      answers?: number | undefined
    }
  | { id: string; role: 'note'; note: IdentifiedNote }
  | { id: string; role: 'scope'; label: string }
  | { id: string; role: 'rewound'; turn: number; restored?: { reverted: number; removed: number } | undefined }
  | {
      id: string
      role: 'sent'
      targetTitle: string
      queued: boolean
      sendId: string
      at: number
      title?: string | undefined
      declined?: boolean | undefined
      trusted?: boolean | undefined
      relation?: FamilyRelation | undefined
      retracted?: boolean | undefined
      retractFailed?: boolean | undefined
    }
  | { id: string; role: 'blocked'; targetTitle: string; body: string }
  | {
      id: string
      role: 'disambiguate'
      requestId: string
      query: string
      candidates: MsgCandidate[]
      unmatched?: true | undefined
      status: 'pending' | 'done' | 'cancelled'
    }
  | {
      id: string
      role: 'confirm'
      requestId: string
      targetTitle: string
      projectId: ProjectId
      projectName: string
      body: string
      title?: string | undefined
      needsResponse?: boolean | undefined
      checkIn?: SendCheckIn | undefined
      mentioned?: string | undefined
      status: 'pending' | 'sent' | 'cancelled'
    }
  | {
      id: string
      role: 'question'
      requestId: string
      toolUseId: string
      questions: AgentQuestion[]
      status: 'pending' | 'answered' | 'cancelled'
      answers?: string[][] | null
      cancelReason?: GateCancelReason | undefined
      async?: true
      at?: number | undefined
    }
  | {
      id: string
      role: 'startGate'
      requestId: string
      tasks: StartProposal[]
      decided: Record<number, StartRecord>
      decidedAt: Record<number, number>
      status: 'pending' | 'done' | 'cancelled'
    }
  | { id: string; role: 'nestRecord'; record: NestRecord }
  | { id: string; role: 'carried'; from: AgentEngine; entries: CarriedEntry[] }
  | { id: string; role: 'scheduleGate'; requestId: string; proposal: ScheduleProposal; status: 'pending' | 'answered' }
