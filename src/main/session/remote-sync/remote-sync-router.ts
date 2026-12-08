// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RemoteSyncStatus } from '@shared/protocol'
import { capsOf, sessionEngine } from '@shared/engines'
import type { Ports } from '../../ports'
import type { RemoteSyncCoordinator } from './remote-sync-coordinator'

type RouterPorts = Pick<Ports, 'sessionStore' | 'codexEngine' | 'usage'>
type Route = 'claude' | 'codex' | 'none'

const UNSUPPORTED: RemoteSyncStatus = { state: 'error', reason: 'engine-unsupported' }

export class RemoteSyncRouter {
  public constructor(
    private readonly claude: Pick<RemoteSyncCoordinator, 'start' | 'stop' | 'status'>,
    private readonly ports: RouterPorts
  ) {}

  public async start(sessionId: string): Promise<RemoteSyncStatus> {
    const codex = this.ports.codexEngine
    switch (this.route(sessionId)) {
      case 'claude':
        return this.claude.start(sessionId)
      case 'codex': {
        const before = codex!.remote.status().state
        const status = await codex!.remote.setWanted(true)
        if (before === 'off' || before === 'error') this.ports.usage?.count('remote.started')
        return status
      }
      case 'none':
        return UNSUPPORTED
    }
  }

  public stop(sessionId: string): Promise<RemoteSyncStatus> {
    switch (this.route(sessionId)) {
      case 'claude':
        return this.claude.stop(sessionId)
      case 'codex':
        return this.ports.codexEngine!.remote.setWanted(false)
      case 'none':
        return Promise.resolve(UNSUPPORTED)
    }
  }

  public status(sessionId: string): RemoteSyncStatus {
    switch (this.route(sessionId)) {
      case 'claude':
        return this.claude.status(sessionId)
      case 'codex':
        return this.ports.codexEngine!.remote.status()
      case 'none':
        return UNSUPPORTED
    }
  }

  private route(sessionId: string): Route {
    const session = this.ports.sessionStore.getSession(sessionId)
    const remote = session ? capsOf(sessionEngine(session)).remote : 'claude-bridge'
    if (remote === 'claude-bridge') return 'claude'
    return remote === 'codex-env' && this.ports.codexEngine ? 'codex' : 'none'
  }
}
