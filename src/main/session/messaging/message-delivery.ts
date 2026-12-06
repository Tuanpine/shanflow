// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import type {
  AgentEvent,
  OptionOverrides,
  PageNotesPart,
  PromptFile,
  PromptImage,
  SendMention,
  UserNest
} from '@shared/protocol'
import { bareCommand } from '@shared/slash-commands'
import type { AgentRun, Ports, SteerControl } from '../../ports'
import { liveSteering } from '../turn/live-steering'
import type { SteerPush } from '../turn/turn-dispatch'
import type { RecoveredSteer } from '../turn/turn-events'
import type { OwnQueued, QueuedMessage, UnifiedQueue } from './message-queue'
import { SteerOrigins } from './steer-origins'
import { loopHint, type PeerLoopGuard } from './peer-loop-guard'
import { FAMILY_REPLY_HINT, buildInjectPrompt, buildReportPrompt } from '../../transcript'
import { logger } from '../../platform/logger'
import { sessionRef, takesNoAppPrompts } from '../session-lookup'

const dlog = logger('message-delivery')

export type InjectedMessage = Pick<
  QueuedMessage,
  'from' | 'fromId' | 'sendId' | 'text' | 'title' | 'needsResponse' | 'hopsSinceUser' | 'report'
> & { awaited?: true }

function injectPrompt(m: InjectedMessage, fromParent: boolean): string {
  if (m.report) return buildReportPrompt(m.report)
  const hints = [fromParent && !m.awaited ? FAMILY_REPLY_HINT : undefined, loopHint(m.hopsSinceUser)].filter((h) => !!h)
  return buildInjectPrompt({ ...m.from, id: m.fromId }, m.text, {
    title: m.title,
    needsResponse: m.needsResponse,
    awaited: m.awaited,
    hint: hints.length ? hints.join('\n\n') : undefined
  })
}

function injectedMeta(m: InjectedMessage): { title?: string; needsResponse?: boolean; nest?: UserNest } {
  return {
    ...(m.title ? { title: m.title } : {}),
    ...(m.needsResponse !== undefined ? { needsResponse: m.needsResponse } : {}),
    ...(m.report ? { nest: { kind: 'report' as const, rows: m.report } } : {})
  }
}

export interface DeliverOwnPromptParams {
  attachments?:
    | { images?: PromptImage[] | undefined; files?: PromptFile[] | undefined; pageNotes?: PageNotesPart | undefined }
    | undefined
  mention?: SendMention | undefined
  clientMsgId: string
  steer: boolean
}

export interface DeliveryHost {
  isMidTurn(sessionId: string): boolean
  isStopped(sessionId: string): boolean
  liveRun(sessionId: string): AgentRun | undefined
  runTurn(sessionId: string, prompt: string, perCall: OptionOverrides, images?: PromptImage[]): void
  deliverOwnPrompt(sessionId: string, text: string, params: DeliverOwnPromptParams): void
  pushSteer(steering: SteerControl, steer: SteerPush): Promise<void>
  mirrorPrompt(sessionId: string, text: string, ids: string[]): void
}

type MessageDeliveryPorts = Pick<Ports, 'sessionStore' | 'enginePolicy'>

export interface MessageDeliveryDeps {
  emit: (event: AgentEvent) => void
  ports: MessageDeliveryPorts
  host: DeliveryHost
  queue: UnifiedQueue
  loop: PeerLoopGuard
}

export class MessageDelivery {
  private readonly emit: (event: AgentEvent) => void
  private readonly ports: MessageDeliveryPorts
  private readonly host: DeliveryHost
  private readonly queue: UnifiedQueue
  private readonly loop: PeerLoopGuard
  private readonly origins = new SteerOrigins()

  public constructor(deps: MessageDeliveryDeps) {
    this.emit = deps.emit
    this.ports = deps.ports
    this.host = deps.host
    this.queue = deps.queue
    this.loop = deps.loop
  }

  public inject(targetId: string, message: InjectedMessage): void {
    if (this.refusesPrompts(targetId, message)) return
    const prompt = this.announce(targetId, message)
    this.host.runTurn(targetId, prompt, {})
    this.host.mirrorPrompt(targetId, prompt, [message.sendId])
  }

  public announce(targetId: string, message: InjectedMessage): string {
    this.show(targetId, message)
    this.loop.onPeerDelivered(targetId, message.hopsSinceUser, false)
    return this.promptFor(targetId, message)
  }

  public show(targetId: string, message: InjectedMessage): void {
    this.emit({ type: 'message.injected', sessionId: targetId, from: message.from, body: message.text, ...injectedMeta(message) })
  }

  public flush(sessionId: string): void {
    if (this.host.isMidTurn(sessionId)) return
    if (this.host.isStopped(sessionId)) return
    if (!this.ports.sessionStore.getSession(sessionId)) return
    this.queue.flushHead(sessionId, (picked) => {
      if (picked.kind === 'own') this.deliverOwn(sessionId, picked.item)
      else this.inject(sessionId, picked.item)
    })
  }

  public deliverOwn(sessionId: string, own: OwnQueued): void {
    const willSteer = !!liveSteering(this.host, sessionId)
    const command = bareCommand(own.text)
    this.emit({
      type: 'queue.injected',
      sessionId,
      clientMsgId: own.clientMsgId,
      text: own.text,
      ...(willSteer ? { steer: true } : {}),
      ...(command ? { command } : {}),
      ...(own.answer ? { answer: own.answer } : {})
    })
    if (willSteer) this.origins.record(sessionId, own.clientMsgId, { kind: 'own', item: own })
    this.host.deliverOwnPrompt(sessionId, own.text, {
      attachments: { images: own.images, files: own.files, pageNotes: own.pageNotes },
      mention: own.mention,
      clientMsgId: own.clientMsgId,
      steer: willSteer
    })
  }

  public async deliver(sessionId: string, sendId: string): Promise<void> {
    const refuses = this.host.isStopped(sessionId) || !!this.host.liveRun(sessionId)
    if (this.host.isMidTurn(sessionId) && !liveSteering(this.host, sessionId) && refuses) return
    const msg = this.queue.takeInbound(sessionId, sendId)
    if (msg) await this.carry(sessionId, msg)
  }

  public async steerIn(sessionId: string, msg: Omit<QueuedMessage, 'seq'>): Promise<boolean> {
    const result = await this.carry(sessionId, this.queue.stamp(msg))
    return result === 'steered' || result === 'started'
  }

  public reaches(childId: string, parentId: string): boolean {
    const child = this.ports.sessionStore.getSession(childId)
    const parent = this.ports.sessionStore.getSession(parentId)
    return !child || !parent || !this.ports.enginePolicy?.refusal(sessionRef(child), sessionRef(parent), 'message')
  }

  private refusesPrompts(sessionId: string, message: InjectedMessage): boolean {
    const cut = message.report?.some((r) => !this.reaches(r.childId, sessionId)) === true
    if (!cut && !takesNoAppPrompts(this.ports, sessionId)) return false
    const why = cut ? 'a reporting child may not reach it' : 'the session takes no prompts from the app'
    dlog.warn(`[${sessionId.slice(0, 8)}] ${message.report ? 'report shown, not sent' : 'message dropped'}: ${why}`)
    if (message.report) this.show(sessionId, message)
    return true
  }

  private async carry(sessionId: string, msg: QueuedMessage): Promise<'steered' | 'queued' | 'started' | 'dropped'> {
    if (this.refusesPrompts(sessionId, msg)) return 'dropped'
    const clientMsgId = randomUUID()
    const steering = liveSteering(this.host, sessionId)
    this.emit({
      type: 'message.injected',
      sessionId,
      from: msg.from,
      body: msg.text,
      ...injectedMeta(msg),
      ...(steering ? { steer: true, clientMsgId } : {})
    })
    const prompt = this.promptFor(sessionId, msg)
    if (steering) {
      this.loop.onPeerDelivered(sessionId, msg.hopsSinceUser, true)
      this.origins.record(sessionId, clientMsgId, { kind: 'inbound', msg })
      try {
        await this.host.pushSteer(steering, { sessionId, prompt, clientMsgId })
        this.host.mirrorPrompt(sessionId, prompt, [msg.sendId, clientMsgId])
        return 'steered'
      } catch (e) {
        dlog.warn(`[${sessionId.slice(0, 8)}] steer delivery failed (${e instanceof Error ? e.message : e})`)
        if (!this.origins.take(sessionId, clientMsgId)) return 'queued'
        if (this.host.liveRun(sessionId)) {
          this.queue.restoreInbound(sessionId, msg)
          this.emit({ type: 'steer.returned', sessionId, clientMsgId })
          return 'queued'
        }
      }
    }
    this.loop.onPeerDelivered(sessionId, msg.hopsSinceUser, false)
    this.host.runTurn(sessionId, prompt, {})
    this.host.mirrorPrompt(sessionId, prompt, [msg.sendId])
    return 'started'
  }

  public parkRecovered(sessionId: string, steer: RecoveredSteer): void {
    const origin = this.origins.take(sessionId, steer.clientMsgId)
    if (origin?.kind === 'inbound') return this.queue.restoreInbound(sessionId, origin.msg)
    if (origin?.kind === 'own') return this.queue.restoreOwn(sessionId, origin.item)
    const { clientMsgId, text, images, files, pageNotes, mention } = steer
    this.queue.enqueueOwn(sessionId, {
      clientMsgId,
      text,
      ...(images?.length ? { images } : {}),
      ...(files?.length ? { files } : {}),
      ...(pageNotes ? { pageNotes } : {}),
      ...(mention ? { mention } : {})
    })
  }

  public requeueTakenBack(sessionId: string, clientMsgId: string): void {
    const origin = this.origins.take(sessionId, clientMsgId)
    if (origin?.kind === 'inbound') this.queue.restoreInbound(sessionId, origin.msg)
  }

  public dropSession(sessionId: string): void {
    this.origins.drop(sessionId)
  }

  private promptFor(targetId: string, m: InjectedMessage): string {
    const parentId = this.ports.sessionStore.getSession(targetId)?.parentId
    return injectPrompt(m, !!parentId && parentId === m.fromId)
  }
}
