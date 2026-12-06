// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import type {
  AgentEvent,
  ChatMessage,
  ChildReportRow,
  ConversationSummary,
  OptionOverrides,
  PageNotesPart,
  PromptFile,
  PromptImage,
  QuestionAnswer,
  SendMention
} from '@shared/protocol'
import type { AgentRun, PeerSendOptions, SteerControl } from '../../ports'
import type { SendExtras, SteerPush } from '../turn/turn-dispatch'
import type { RecoveredSteer } from '../turn/turn-events'
import type { MessagingBroker } from './messaging'
import type { AgentSessionRow, SessionStarts, StartRequest } from './cross-session-tools'
import type { Ports } from '../../ports'
import { UnifiedQueue, type QueuedMessage } from './message-queue'
import { InboxTracker } from './inbox-tracker'
import { ConversationReader } from './conversation-reader'
import { SendResolver } from './send-resolver'
import { PeerLoopGuard } from './peer-loop-guard'
import { MessageDelivery } from './message-delivery'
import { ReportDelivery } from './report-delivery'
import { PulledResults } from './pulled-results'
import { isBareCommand } from '@shared/slash-commands'
import { logger } from '../../platform/logger'

export type { QueuedMessage } from './message-queue'

const dlog = logger('messaging-delivery')

export interface TurnHost {
  isMidTurn(sessionId: string): boolean
  isStopped(sessionId: string): boolean
  liftStop(sessionId: string): void
  hasOpenGate(sessionId: string): boolean
  liveRun(sessionId: string): AgentRun | undefined
  turnTargetHint(sessionId: string): string | undefined
  isSendTrusted(fromSessionId: string, targetId: string, allApplies: boolean): boolean
}

export interface TurnStarter {
  runTurn(sessionId: string, prompt: string, perCall: OptionOverrides, images?: PromptImage[]): void
  sendPrompt(sessionId: string, prompt: string, overrides?: OptionOverrides, extras?: SendExtras): Promise<unknown>
  pushSteer(steering: SteerControl, steer: SteerPush): Promise<void>
  mirrorPrompt(sessionId: string, text: string, ids: string[]): void
}

type MessageHubPorts = Pick<Ports, 'sessionStore' | 'chatStore' | 'projectStore' | 'remoteBridge' | 'enginePolicy' | 'transcripts' | 'nestRecords'>

export class MessageHub {
  private readonly queue: UnifiedQueue
  private readonly delivery: MessageDelivery
  private readonly inbox: InboxTracker
  private readonly conversations: ConversationReader
  private readonly sends: SendResolver
  private readonly loop = new PeerLoopGuard()
  private readonly prompted = new Set<string>()
  private readonly reports: ReportDelivery
  public readonly pulled: PulledResults
  private starter?: TurnStarter
  private spawner?: SessionStarts

  constructor(
    private emit: (event: AgentEvent) => void,
    private ports: MessageHubPorts,
    private messaging: MessagingBroker,
    private host: TurnHost
  ) {
    this.queue = new UnifiedQueue(emit, (id) => host.isStopped(id))
    this.delivery = new MessageDelivery({
      emit,
      ports,
      queue: this.queue,
      loop: this.loop,
      host: {
        isMidTurn: (id) => host.isMidTurn(id),
        isStopped: (id) => host.isStopped(id),
        liveRun: (id) => host.liveRun(id),
        runTurn: (id, prompt, perCall, images) => this.requireStarter().runTurn(id, prompt, perCall, images),
        deliverOwnPrompt: (id, text, p) =>
          void this.requireStarter()
            .sendPrompt(id, text, {}, {
              attachments: p.attachments,
              mention: p.mention,
              clientMsgId: p.clientMsgId,
              delivery: p.steer ? 'steer' : 'fresh'
            })
            .catch((err: unknown) =>
              dlog.warn(`[${id.slice(0, 8)}] queued prompt delivery failed (${err instanceof Error ? err.message : String(err)})`)
            ),
        pushSteer: (steering, steer) => this.requireStarter().pushSteer(steering, steer),
        mirrorPrompt: (id, text, ids) => this.requireStarter().mirrorPrompt(id, text, ids)
      }
    })
    this.pulled = new PulledResults(ports, emit)
    this.reports = new ReportDelivery({
      queue: this.queue,
      delivery: this.delivery,
      loop: this.loop,
      parentOf: (childId) => ports.sessionStore.getSession(childId)?.parentId,
      busy: (id) => host.isMidTurn(id) || host.isStopped(id) || this.queue.isPaused(id) || host.hasOpenGate(id),
      running: (id) => host.isMidTurn(id),
      pulled: this.pulled
    })
    this.inbox = new InboxTracker(emit)
    this.conversations = new ConversationReader(ports)
    this.sends = new SendResolver({
      ports,
      messaging,
      host,
      emit,
      queue: this.queue,
      loop: this.loop,
      bumpInbox: (targetId, fromId) => this.inbox.bump(targetId, fromId),
      nextReply: (targetId, signal) => this.pulled.nextReply(targetId, signal),
      inject: (targetId, msg) => this.delivery.inject(targetId, msg),
      steerIn: (targetId, msg) => this.delivery.steerIn(targetId, msg)
    })
  }

  public attachTurnStarter(starter: TurnStarter): void {
    this.starter = starter
  }

  private requireStarter(): TurnStarter {
    if (!this.starter) throw new Error('MessageHub used before attachTurnStarter()')
    return this.starter
  }

  public attachSpawner(spawner: SessionStarts): void {
    this.spawner = spawner
  }

  public startSessions(fromSessionId: string, requests: StartRequest[], signal: AbortSignal): Promise<string> {
    if (!this.spawner) return Promise.resolve('Error: starting sessions is not available.')
    return this.spawner.startSessions(fromSessionId, requests, signal)
  }

  public deliverReport(parentId: string, row: ChildReportRow, quiet = false): void {
    this.reports.deliver(parentId, row, quiet)
  }

  public takeHeldReport(sessionId: string): string | undefined {
    return this.reports.takeForPrompt(sessionId)
  }

  public dropReportRows(parentId: string, childId: string): void {
    this.reports.dropRows(parentId, childId)
  }

  dropSession(sessionId: string): void {
    this.prompted.delete(sessionId)
    this.reports.dropSession(sessionId)
    this.inbox.drop(sessionId)
    this.queue.dropSession(sessionId)
    this.loop.dropSession(sessionId)
    this.delivery.dropSession(sessionId)
  }

  listSessionsForAgent(fromSessionId: string, query?: string): AgentSessionRow[] {
    return this.sends.listSessionsForAgent(fromSessionId, query)
  }

  sendMessage(fromSessionId: string, target: string, body: string, options?: PeerSendOptions): Promise<string> {
    return this.sends.sendMessage(fromSessionId, target, body, options)
  }

  flushQueue(sessionId: string): void {
    this.reports.showHeld(sessionId)
    this.delivery.flush(sessionId)
  }

  enqueuePrompt(
    sessionId: string,
    item: {
      clientMsgId: string
      text: string
      images?: PromptImage[] | undefined
      files?: PromptFile[] | undefined
      pageNotes?: PageNotesPart | undefined
      mention?: SendMention | undefined
    }
  ): void {
    this.queue.enqueueOwn(sessionId, item)
    if (!this.prompted.has(sessionId)) this.flushQueue(sessionId)
  }

  public parkRecoveredSteer(sessionId: string, steer: RecoveredSteer): void {
    this.delivery.parkRecovered(sessionId, steer)
  }

  public requeueTakenBack(sessionId: string, clientMsgId: string): void {
    this.delivery.requeueTakenBack(sessionId, clientMsgId)
  }

  removeQueued(sessionId: string, clientMsgId: string): void {
    this.queue.removeOwn(sessionId, clientMsgId)
  }

  sendQueuedNow(sessionId: string, clientMsgId: string): void {
    const row = this.queue.ownItem(sessionId, clientMsgId)
    if (row && isBareCommand(row.text) && this.host.liveRun(sessionId)) return
    this.queue.takeOwn(sessionId, clientMsgId, (item) => this.delivery.deliverOwn(sessionId, item))
  }

  public sendOwnNow(sessionId: string, text: string, answer?: QuestionAnswer): void {
    this.delivery.deliverOwn(sessionId, this.queue.stamp({ clientMsgId: randomUUID(), text, answer }))
  }

  async deliverInbound(sessionId: string, sendId: string): Promise<void> {
    await this.delivery.deliver(sessionId, sendId)
  }

  pendingCount(): number {
    return this.queue.pendingCount()
  }

  public queuedSessionIds(): string[] {
    return this.queue.queuedSessionIds()
  }

  reorderQueue(sessionId: string, orderedIds: string[]): void {
    this.queue.reorder(sessionId, orderedIds)
  }

  public onTurnEnded(sessionId: string): void {
    this.prompted.delete(sessionId)
    this.loop.onTurnEnded(sessionId)
    this.flushQueue(sessionId)
  }

  public onUserPrompt(sessionId: string): void {
    this.prompted.add(sessionId)
    this.loop.onUserPrompt(sessionId)
  }

  retractSend(sendId: string): boolean {
    const targetId = this.queue.retract(sendId, (tid, msg) => this.inbox.unbump(tid, msg.fromId))
    if (targetId === undefined) return false
    dlog.info(`[${targetId.slice(0, 8)}] inbound retracted by sender (was parked)`)
    return true
  }

  async declineInbound(sessionId: string, sendId: string): Promise<void> {
    this.queue.removeInbound(sessionId, sendId, (msg) => this.declineMessage(sessionId, msg))
  }

  public refreshQueueHold(sessionId: string): void {
    this.queue.refreshHold(sessionId)
  }

  setQueuePaused(sessionId: string, paused: boolean): void {
    if (!paused) this.host.liftStop(sessionId)
    this.queue.setPaused(sessionId, paused, () => this.flushQueue(sessionId))
  }

  public isQueuePaused(sessionId: string): boolean {
    return this.queue.isPaused(sessionId)
  }

  private declineMessage(recipientId: string, msg: QueuedMessage): void {
    if (msg.report) return
    const recipient = this.ports.sessionStore.getSession(recipientId)
    if (recipient) {
      this.ports.chatStore.appendMessage(recipientId, msg.fromId, {
        fromTitle: recipient.title,
        text: `${recipient.title} declined your message — “${msg.text.trim()}”`
      })
    }
    this.emit({ type: 'message.declined', sessionId: msg.fromId, sendId: msg.sendId })
  }

  markRead(sessionId: string, peerId?: string): void {
    this.inbox.markRead(sessionId, peerId)
  }

  getChatHistory(sessionId: string, peerId: string): ChatMessage[] {
    return this.conversations.getChatHistory(sessionId, peerId)
  }

  listConversations(sessionId: string): ConversationSummary[] {
    return this.conversations.listConversations(sessionId)
  }
}
