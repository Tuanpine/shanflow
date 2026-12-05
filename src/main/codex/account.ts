// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAccountKind } from '@shared/protocol'
import { logger } from '../platform/logger'
import { accountFacts } from './auth-facts'
import { CodexUnavailableError } from './errors'
import type { AccountRead } from './m3-seams'
import { REQUEST_TIMEOUT, RpcError, SERVER_GONE, type RpcConnection } from './server/rpc'

export interface AccountObserver {
  accountRead(read: AccountRead, generation: number): void
  rejected(): void
}

interface AccountCheck {
  generation: number
  read: Promise<AccountRead>
}

interface VerifiedAccount {
  generation: number
  read: AccountRead
}

const NO_OBSERVER: AccountObserver = {
  accountRead: () => undefined,
  rejected: () => undefined
}

const log = logger('codex/account')

const isErrorReply = (err: unknown): err is RpcError =>
  err instanceof RpcError && err.code !== SERVER_GONE && err.code !== REQUEST_TIMEOUT

export class AccountGate {
  private verified: VerifiedAccount | undefined
  private inFlight: AccountCheck | undefined

  public constructor(private readonly observer: AccountObserver = NO_OBSERVER) {}

  public async ensureSignedIn(rpc: RpcConnection, generation: number): Promise<void> {
    const read = await this.read(rpc, generation)
    if (read.kind === 'signed-out') throw new CodexUnavailableError('signed-out', 'account/read reports no signed-in account')
  }

  public read(rpc: RpcConnection, generation: number): Promise<AccountRead> {
    if (this.verified?.generation === generation) return Promise.resolve(this.verified.read)
    if (this.inFlight?.generation === generation) return this.inFlight.read
    const check: AccountCheck = { generation, read: this.fetch(rpc, generation) }
    this.inFlight = check
    const clear = (): void => {
      if (this.inFlight === check) this.inFlight = undefined
    }
    check.read.then(clear, clear)
    return check.read
  }

  public kind(generation: number): EngineAccountKind | undefined {
    const read = this.verified?.generation === generation ? this.verified.read : undefined
    return read?.kind === 'signed-in' ? read.account : undefined
  }

  public invalidate(rejected = false): void {
    this.verified = undefined
    if (rejected) this.observer.rejected()
  }

  private async fetch(rpc: RpcConnection, generation: number): Promise<AccountRead> {
    const read = await rpc.request('account/read', {}).then(accountFacts, (err: unknown) => unknownAccount(err))
    if (read.kind === 'signed-in') this.verified = { generation, read }
    this.observer.accountRead(read, generation)
    return read
  }
}

function unknownAccount(err: unknown): AccountRead {
  if (!isErrorReply(err)) throw err
  log.warn(`account/read failed (${err.code} ${err.message}): the account is unknown, the turn proceeds`)
  return { kind: 'unknown', error: err.message }
}
