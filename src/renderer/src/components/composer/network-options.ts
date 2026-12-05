// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEngine, NetworkMode, PermissionMode } from '@shared/protocol'
import type { State } from '../../store/types'

export interface NetworkOption {
  value: NetworkMode
  label: string
  desc: string
}

export const NETWORK_OPTIONS: NetworkOption[] = [
  { value: 'off', label: 'Off', desc: 'Commands can’t reach the internet, unless you allow it on a card for one turn' },
  { value: 'on', label: 'On', desc: 'Commands in the sandbox can reach any host' }
]

export const NETWORK_SETTING_LABEL = 'Network access'
export const NETWORK_PROJECT_TEACH =
  'Lets commands in Codex’s sandbox reach any host, for Codex sessions in this project. Applies from the next turn. A sub-agent keeps the network setting it started with.'

export const networkOf = (value: unknown): NetworkMode => (value === 'on' ? 'on' : 'off')

const networkLabel = (mode: NetworkMode): string => (mode === 'on' ? 'On' : 'Off')

export function networkInheritLabel(project: NetworkMode | undefined): string {
  return project === undefined ? 'Inherit — Default (Off)' : `Inherit — Project (${networkLabel(networkOf(project))})`
}

type NetworkState = Pick<State, 'activeId' | 'projects' | 'selectedProjectId' | 'effectiveOptions'>

export function shownNetwork(s: NetworkState): NetworkMode {
  if (s.activeId) return networkOf(s.effectiveOptions(s.activeId).network)
  return networkOf(s.projects.find((p) => p.id === s.selectedProjectId)?.settings?.network)
}

export function networkTitleSuffix(engine: AgentEngine, mode: PermissionMode, network: NetworkMode): string {
  return engine === 'codex' && mode !== 'bypass' && network === 'on' ? ' · network on' : ''
}
