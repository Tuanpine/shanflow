// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_NAME } from '@shared/codex'
import type {
  AgentEngine,
  AuthWithoutConnectors,
  ClaudeAuthWithoutConnectors,
  McpCapabilities,
  McpRoster,
  McpServerState,
  McpServerView,
  McpSource
} from '@shared/protocol'

export interface McpGroup {
  source: McpSource
  title: string
  gloss?: string
}

export const GROUPS: McpGroup[] = [
  { source: 'project', title: 'Project', gloss: 'shared with the repo in' },
  { source: 'local', title: 'Local', gloss: 'only you, this project' },
  { source: 'user', title: 'User', gloss: 'all your projects' },
  { source: 'plugin', title: 'Plugin' },
  { source: 'managed', title: 'Organization' }
]

export type ConnectorKind = NonNullable<McpCapabilities['connectorKind']>

export const CONNECTORS: Record<ConnectorKind, { title: string; owner: string }> = {
  'claude.ai': { title: 'claude.ai connectors', owner: 'Managed on claude.ai.' },
  'chatgpt-apps': { title: 'ChatGPT apps', owner: 'Managed in your ChatGPT account.' }
}

export const connectorsActHere = (kind: McpCapabilities['connectorKind']): boolean => kind === 'chatgpt-apps'

export const BROWSE_CHATGPT_APPS = { label: 'Browse ChatGPT apps ↗', url: 'https://chatgpt.com/#settings/Connectors' }

export const PROJECT_FILE: Record<AgentEngine, string> = { claude: '.mcp.json', codex: '.codex/config.toml', antigravity: '' }

export const USER_FILE: Record<AgentEngine, string> = { claude: '~/.claude.json', codex: '~/.codex/config.toml', antigravity: 'agy’s own MCP configuration' }

const ENGINE_CLI: Record<AgentEngine, string> = { claude: 'Claude Code', codex: 'Codex', antigravity: 'Antigravity' }

export const CODEX_INTRO = 'Model Context Protocol servers give Codex extra tools and data sources. Codex reads them from your Codex config.'

export function everywhereReach({ engine, capabilities }: Pick<McpRoster, 'engine' | 'capabilities'>): string | undefined {
  if (!capabilities.disableTiers.includes('everywhere')) return undefined
  const reach = `Turning a server off applies to every project, and ${ENGINE_NAME[engine]} desktop and the CLI follow it.`
  return capabilities.toggleApplies === 'nextOpen' ? `${reach} Sessions already open keep their current servers until they’re reopened.` : reach
}

export const PROJECT_FILE_BLOCKED: Partial<Record<AgentEngine, string>> = {
  codex: 'Set in this project’s Codex config (.codex/config.toml), so ShanFlow can’t turn it off. Changing it there changes it for everyone who uses this project’s config.'
}

export const STATE_TEXT: Record<McpServerState, string> = {
  connected: 'Connected',
  starting: 'Starting…',
  'not-running': 'Not running',
  disabled: 'Off',
  'needs-auth': 'Needs sign-in',
  failed: 'Failed',
  unknown: 'Unknown',
  'pending-approval': 'Waiting for approval',
  rejected: 'Rejected'
}

export type McpMark = 'ok' | 'bad' | 'auth' | 'off' | 'unk' | 'wait' | 'rej' | 'start'

export const MARK: Record<McpServerState, McpMark> = {
  connected: 'ok',
  starting: 'start',
  'not-running': 'off',
  disabled: 'off',
  'needs-auth': 'auth',
  failed: 'bad',
  unknown: 'unk',
  'pending-approval': 'wait',
  rejected: 'rej'
}

export const CONFIG_FACT: ReadonlySet<McpServerState> = new Set(['disabled', 'pending-approval', 'rejected'])

export const REACH = 'A switch is yours alone. It turns a server off for you in this project, and terminal'

export const NEXT_TURN: Record<McpCapabilities['toggleApplies'], string> = {
  live: 'It starts with the next turn.',
  nextOpen: 'New sessions start it. Open ones get it when they’re reopened.'
}

export const OFF_TIMING: Partial<Record<McpCapabilities['toggleApplies'], string>> = {
  nextOpen: 'New sessions won’t start it. Open ones keep it until they’re reopened.'
}

export const ADDED_AFTER = 'Added after this session started. It starts with the next turn.'

export const unknownWhy = (engine: AgentEngine): string => `${ENGINE_CLI[engine]} didn’t report how it’s doing.`

export const REJECTED_WHY = 'Claude Code won’t start it here.'

export const UNTIL_QUIT = 'Approved until you quit'

export const UNTIL_QUIT_WHY =
  'Claude Code can’t keep your answer here: this folder isn’t a git repository, or its .claude/settings.local.json is committed. The approval lasts until you quit ShanFlow.'

export const APPROVED_BY_ALL: Partial<Record<NonNullable<McpServerView['approvedBy']>, string>> = {
  'user-setting': 'Approved by your Claude Code setting that approves every project server.',
  organization: 'Approved by your organization’s setting that approves every project server.'
}

export const SIGNING_IN_WHY: Record<AgentEngine, string> = {
  claude: 'Finish signing in in your browser. ShanFlow waits about 5 minutes, then your Claude sessions reconnect.',
  codex: 'Finish signing in in your browser. ShanFlow waits about 3 minutes.',
  antigravity: 'Finish signing in in your browser.'
}

export const SIGN_IN: Record<AgentEngine, string> = { claude: 'Sign in ↗', codex: 'Connect ↗', antigravity: 'Sign in ↗' }

export const USE_TERMINAL = 'ShanFlow can’t sign in to this one for you. Run this in a terminal, in this project’s folder:'

export const READ_ONLY: Partial<Record<McpSource, string>> = {
  managed: 'Set by your organization.'
}

export const CONNECTORS_FOOT = 'To stop using them in ShanFlow,'

export const CONNECTORS_OFF = 'Off in ShanFlow. Terminal claude still uses them.'

const VIA: Record<AuthWithoutConnectors, string> = {
  'api-key': 'is signed in with an API key',
  bedrock: 'runs through Amazon Bedrock',
  vertex: 'runs through Google Vertex AI',
  cloud: 'runs through a cloud provider',
  provider: 'uses another model provider'
}

const ABSENT: Record<ConnectorKind, (via: string) => string> = {
  'claude.ai': (via) => `Connectors come with a claude.ai sign-in. Claude Code here ${via}, so there are none.`,
  'chatgpt-apps': (via) => `ChatGPT apps need a ChatGPT sign-in. Codex ${via}, so there are none.`
}

export function connectorsAbsentWhy(kind: ConnectorKind, why: AuthWithoutConnectors | 'unreadable'): string {
  return why === 'unreadable' ? `Couldn’t read your ${CONNECTORS[kind].title}.` : ABSENT[kind](VIA[why])
}

export const chromeAbsentWhy = (auth: ClaudeAuthWithoutConnectors): string =>
  `Claude in Chrome comes with a claude.ai sign-in. Claude Code here ${VIA[auth]}, so it can't use your Chrome.`

export function approvalWhy(remote: boolean): string {
  return remote
    ? 'This project’s .mcp.json asks to connect to it. Approve only if you trust that address. Claude Code keeps your answer, so terminal claude follows it.'
    : 'This project’s .mcp.json asks to run it. Approve only if you trust that command. Claude Code keeps your answer, so terminal claude follows it.'
}

export function checkedAgo(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000)
  return min < 1 ? 'just now' : `${min} min ago`
}
