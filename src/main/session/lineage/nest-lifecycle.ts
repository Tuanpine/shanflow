// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, Session, SessionWorktree, StoredNestRecord } from '@shared/protocol'
import { ownsWorktree } from '@shared/protocol'
import { childrenOf } from '@shared/nesting'
import type { Ports } from '../../ports'

type NestLifecyclePorts = Pick<Ports, 'sessionStore' | 'nestRecords'>
type Borrower = Session & { worktree: SessionWorktree }

export type DetachedHook = (parentId: string, childId: string) => void

export class NestLifecycle {
  public constructor(
    private readonly ports: NestLifecyclePorts,
    private readonly emit: (e: AgentEvent) => void,
    private readonly onDetached?: DetachedHook
  ) {}

  public childrenOf(parentId: string): Session[] {
    return childrenOf(this.all().filter((s) => !s.archived), parentId)
  }

  public archivedChildrenOf(parentId: string): Session[] {
    return childrenOf(this.all().filter((s) => s.archived), parentId)
  }

  public isInFamily(session: Session): boolean {
    return !!session.parentId || childrenOf(this.all(), session.id).length > 0
  }

  public detach(childId: string): void {
    const child = this.ports.sessionStore.getSession(childId)
    const parentId = child?.parentId
    if (!child || !parentId) return
    this.unlink(child)
    this.emit({ type: 'sessions.refreshed' })
    const parent = this.ports.sessionStore.getSession(parentId)
    const at = Date.now()
    if (parent) this.record(parent.id, { kind: 'detached-child', at, peerId: child.id, peerTitle: child.title })
    this.record(child.id, { kind: 'detached-from', at, peerId: parentId, peerTitle: parent?.title ?? '' })
    this.onDetached?.(parentId, childId)
  }

  public releaseBeforeDelete(parent: Session): boolean {
    const children = childrenOf(this.all(), parent.id)
    const at = Date.now()
    for (const child of children) {
      this.unlink(child)
      this.record(child.id, { kind: 'detached-from', at, peerId: parent.id, peerTitle: parent.title })
    }
    const handedOver = ownsWorktree(parent) && this.handOverWorktree(parent.id)
    if (children.length > 0 || handedOver) this.emit({ type: 'sessions.refreshed' })
    return handedOver
  }

  private handOverWorktree(ownerId: string): boolean {
    const borrowers = this.all()
      .filter((s): s is Borrower => s.worktree?.borrowedFrom === ownerId)
      .sort((a, b) => a.createdAt - b.createdAt)
    const [heir, ...rest] = borrowers
    if (!heir) return false
    const { borrowedFrom: _owner, ...owned } = heir.worktree
    heir.worktree = owned
    this.ports.sessionStore.upsertSession(heir)
    for (const borrower of rest) {
      borrower.worktree = { ...borrower.worktree, borrowedFrom: heir.id }
      this.ports.sessionStore.upsertSession(borrower)
    }
    return true
  }

  private unlink(child: Session): void {
    delete child.parentId
    this.ports.sessionStore.upsertSession(child)
  }

  private record(sessionId: string, record: StoredNestRecord): void {
    this.ports.nestRecords?.append(sessionId, record)
    this.emit({ type: 'nest.record', sessionId, record })
  }

  private all(): Session[] {
    return this.ports.sessionStore.listAllSessions()
  }
}
