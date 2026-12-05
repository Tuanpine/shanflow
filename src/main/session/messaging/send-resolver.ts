// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import {
  messagingProjectScope,
  type AgentEvent,
  type FamilyRelation,
  type MsgCandidate,
  type Session
} from '@shared/protocol'
import { familyRelation } from '@shared/nesting'
import type { PeerSendOptions, Ports } from '../../ports'
import type { ConfirmVerdict, MessagingBroker, SendDraft } from './messaging'
import type { AgentSessionRow } from './cross-session-tools'
import type { TurnHost } from './messaging-delivery'
import { UnifiedQueue, type QueuedMessage } from './message-queue'
import type { PeerLoopGuard } from './peer-loop-guard'
import type { InjectedMessage } from './message-delivery'
import { liveSteering } from '../turn/live-steering'
import { messageTitle } from '../../transcript'
import { FAMILY_NOTE, TRUSTED_NOTE } from '../../message-card'
import { logger } from '../../platform/logger'

const dlog = logger('send-resolver')

const SEND_ABORTED = 'Cancelled: the call ended before the send was confirmed — nothing was sent.'

const SEND_HELD =
  "Not sent yet — the user hasn't confirmed it and may be away. The send stays open on their screen and goes out if they approve it, so don't send it again. A one-line acknowledgment is enough."

interface ConfirmedSend {
  from: Session
  target: Session
  body: string
  title: string | undefined
  needsResponse: boolean | undefined
}

const skipMark = (auto: boolean, relation: FamilyRelation | undefined): { relation?: FamilyRelation; trusted?: true } =>
  !auto ? {} : relation ? { relation } : { trusted: true }

const skipNote = (auto: boolean, relation: FamilyRelation | undefined): string =>
  !auto ? '' : relation ? FAMILY_NOTE[relation] : TRUSTED_NOTE

const onlyOne = <T,>(xs: T[]): T | undefined => (xs.length === 1 ? xs[0] : undefined)

const byShortId = (q: string, candidates: Session[]): Session[] =>
  /^[0-9a-f]{6,}$/i.test(q) ? candidates.filter((s) => s.id.toLowerCase().startsWith(q.toLowerCase())) : []

type SendResolverPorts = Pick<Ports, 'sessionStore' | 'projectStore' | 'projectLinks' | 'chatStore' | 'usage'>

export interface SendResolverDeps {
  ports: SendResolverPorts
  messaging: MessagingBroker
  host: TurnHost
  emit: (event: AgentEvent) => void
  queue: UnifiedQueue
  loop: PeerLoopGuard
  bumpInbox: (targetId: string, fromId: string) => void
  inject: (targetId: string, message: InjectedMessage) => void
  steerIn: (targetId: string, message: Omit<QueuedMessage, 'seq'>) => Promise<boolean>
}

export class SendResolver {
  constructor(private readonly deps: SendResolverDeps) {}

  private reachableSessions(from: Session): Session[] {
    const scope = messagingProjectScope(
      this.deps.ports.projectLinks?.listLinks() ?? [],
      from.projectId
    )
    return this.deps.ports.sessionStore
      .listSessions()
      .filter((s) => scope.has(s.projectId) && s.id !== from.id && !s.archived)
  }

  listSessionsForAgent(fromSessionId: string, query?: string): AgentSessionRow[] {
    const from = this.deps.ports.sessionStore.getSession(fromSessionId)
    if (!from) return []
    const q = (query ?? '').trim().toLowerCase()
    return this.reachableSessions(from)
      .filter((s) => !q || s.title.toLowerCase().includes(q))
      .sort((a, b) => b.lastActiveAt - a.lastActiveAt)
      .slice(0, 10)
      .map((s) => ({ id: s.id, title: s.title, lastActive: s.lastActiveAt }))
  }

  private toCandidate(s: Session): MsgCandidate {
    return {
      id: s.id,
      title: s.title,
      project: this.deps.ports.projectStore.getProject(s.projectId)?.name ?? '',
      lastActive: s.lastActiveAt,
      presence: this.deps.host.isMidTurn(s.id)
        ? 'running'
        : this.deps.host.hasOpenGate(s.id)
          ? 'waiting'
          : 'idle'
    }
  }

  async sendMessage(
    fromSessionId: string,
    target: string,
    body: string,
    options: PeerSendOptions = {}
  ): Promise<string> {
    const { signal } = options
    if (signal?.aborted) return SEND_ABORTED
    const from = this.deps.ports.sessionStore.getSession(fromSessionId)
    if (!from) return 'Error: unknown sending session.'
    const title = messageTitle(options.title)
    const { needsResponse } = options

    const candidates = this.reachableSessions(from)
    const hint = this.deps.host.turnTargetHint(fromSessionId)
    const pinned = hint ? candidates.find((s) => s.id === hint) : undefined
    const picked = this.pickTarget(target, candidates, pinned)
    const { offered, unmatched } = this.offered(target, candidates)
    const targetId =
      picked?.id ??
      (await this.deps.messaging.askDisambiguation(
        fromSessionId,
        target,
        offered.map((c) => this.toCandidate(c)),
        { signal, unmatched }
      ))
    if (!targetId) return 'Cancelled: no target session selected.'

    if (targetId === fromSessionId) return 'Cannot message yourself.'

    const targetSession = this.deps.ports.sessionStore.getSession(targetId)
    if (!targetSession || targetSession.archived) {
      const goneName = candidates.find((c) => c.id === targetId)?.title ?? target
      this.deps.emit({ type: 'message.blocked', sessionId: fromSessionId, targetTitle: goneName, body })
      return 'Failed: target session is no longer running — nothing was sent.'
    }

    const mentioned = pinned && pinned.id !== targetId ? pinned.title : undefined
    const verdict = await this.confirmSend(from, targetSession, { body, title, needsResponse, mentioned }, signal)
    const send = { from, target: targetSession, body, title, needsResponse }
    if (verdict.held) {
      void verdict.held.then(async (later) => {
        if (later.ok) await this.complete(send, later.editedBody, false)
      })
      return SEND_HELD
    }
    if (!verdict.ok) return 'Send cancelled by the user.'
    return this.complete(send, verdict.editedBody, verdict.auto)
  }

  private async complete(send: ConfirmedSend, editedBody: string | undefined, auto: boolean): Promise<string> {
    const { from, target } = send
    const outBody = editedBody ?? send.body
    const titled = send.title ? { title: send.title } : {}
    const reply = send.needsResponse !== undefined ? { needsResponse: send.needsResponse } : {}
    const project = this.deps.ports.projectStore.getProject(from.projectId)

    this.deps.ports.chatStore.appendMessage(from.id, target.id, { fromTitle: from.title, text: outBody, ...titled })

    const relation = familyRelation(from, target)
    const msg: Omit<QueuedMessage, 'seq'> = {
      from: { title: from.title, project: project?.name ?? '' },
      fromId: from.id,
      sendId: randomUUID(),
      text: outBody,
      ...titled,
      ...reply,
      hopsSinceUser: this.deps.loop.outboundHops(from.id)
    }
    this.deps.bumpInbox(target.id, from.id)
    const { queued, said } = await this.deliver(target, msg, relation === 'child')
    this.deps.ports.usage?.count('message.sent')
    this.deps.emit({
      type: 'message.sent',
      sessionId: from.id,
      targetTitle: target.title,
      queued,
      sendId: msg.sendId,
      ...titled,
      ...skipMark(auto, relation)
    })
    return said + skipNote(auto, relation)
  }

  private async deliver(
    target: Session,
    msg: Omit<QueuedMessage, 'seq'>,
    toChild: boolean
  ): Promise<{ queued: boolean; said: string }> {
    const tag = `[${target.id.slice(0, 8)}] inbound message`
    const steered = toChild && this.steerable(target.id) ? await this.deps.steerIn(target.id, msg) : undefined
    if (steered) {
      dlog.debug(`${tag} STEERED into the running turn`)
      return { queued: false, said: `Delivered to "${target.title}" — it's working, so this joins its current turn.` }
    }
    if (steered === undefined && !this.busy(target.id)) {
      dlog.debug(`${tag} delivered now`)
      this.deps.inject(target.id, msg)
      return { queued: false, said: `Delivered to "${target.title}".` }
    }
    if (steered === undefined) this.deps.queue.enqueueInbound(target.id, msg)
    dlog.debug(`${tag} QUEUED (busy/paused)`)
    return { queued: true, said: this.queuedSaid(target) }
  }

  private queuedSaid(target: Session): string {
    if (this.deps.queue.isPaused(target.id)) return `Queued for "${target.title}" — its queue is paused; will deliver when resumed.`
    if (this.deps.host.isStopped(target.id)) return `Queued for "${target.title}" — its user stopped it; will deliver when it resumes.`
    return `Queued for "${target.title}" — it's busy; will deliver when its current turn finishes.`
  }

  private busy(targetId: string): boolean {
    const { host, queue } = this.deps
    return host.isMidTurn(targetId) || host.isStopped(targetId) || queue.isPaused(targetId) || host.hasOpenGate(targetId)
  }

  private steerable(targetId: string): boolean {
    return !!liveSteering(this.deps.host, targetId) && !this.deps.queue.isPaused(targetId)
  }

  private pickTarget(target: string, candidates: Session[], pinned: Session | undefined): Session | undefined {
    const q = target.trim().replace(/^#/, '')
    const byId = candidates.find((s) => s.id === q) ?? onlyOne(byShortId(q, candidates))
    if (byId) return byId
    const exact = this.exactNames(q, candidates)
    if (exact.length === 1) return exact[0]
    if (pinned && (!exact.length || exact.includes(pinned))) return pinned
    return onlyOne(this.titleMatches(q, candidates))
  }

  private exactNames(q: string, candidates: Session[]): Session[] {
    const name = q.toLowerCase()
    return candidates.filter((s) => s.title.toLowerCase() === name)
  }

  private titleMatches(q: string, candidates: Session[]): Session[] {
    const exact = this.exactNames(q, candidates)
    if (exact.length) return exact
    const name = q.toLowerCase()
    return candidates.filter((s) => s.title.toLowerCase().includes(name))
  }

  private offered(target: string, candidates: Session[]): { offered: Session[]; unmatched: boolean } {
    const matched = this.titleMatches(target.trim().replace(/^#/, ''), candidates)
    return matched.length > 1 ? { offered: matched, unmatched: false } : { offered: candidates, unmatched: !matched.length }
  }

  private async confirmSend(
    from: Session,
    target: Session,
    draft: Pick<SendDraft, 'body' | 'title' | 'needsResponse' | 'mentioned'>,
    signal: AbortSignal | undefined
  ): Promise<ConfirmVerdict & { auto: boolean }> {
    const family = !!familyRelation(from, target)
    const trusted = family || this.deps.host.isSendTrusted(from.id, target.id, target.projectId === from.projectId)
    const checkIn = trusted ? this.deps.loop.checkIn(from.id, target.id) : undefined
    const tag = `[${from.id.slice(0, 8)}] → [${target.id.slice(0, 8)}]`
    if (trusted && !checkIn && !draft.mentioned) {
      this.deps.loop.recordSend(from.id, target.id)
      dlog.info(`${tag} send ok (confirm skipped:${family ? 'family' : 'trusted'})`)
      return { ok: true, auto: true }
    }
    const projectName = this.deps.ports.projectStore.getProject(target.projectId)?.name ?? ''
    const card = { targetTitle: target.title, projectId: target.projectId, projectName, ...draft, checkIn }
    const approved = (verdict: ConfirmVerdict): ConfirmVerdict => {
      if (!verdict.ok) return verdict
      this.deps.loop.onSendApproved(from.id)
      this.deps.loop.recordSend(from.id, target.id)
      dlog.info(
        `${tag} send ok (confirm approved${checkIn ? `:check-in-${checkIn.reason}` : ''}${draft.mentioned ? ':off-mention' : ''}${verdict.editedBody ? ':edited' : ''})`
      )
      return verdict
    }
    const verdict = await this.deps.messaging.askConfirm(from.id, target.id, card, signal)
    if (verdict.held) return { ...verdict, held: verdict.held.then(approved), auto: false }
    return { ...approved(verdict), auto: false }
  }
}
