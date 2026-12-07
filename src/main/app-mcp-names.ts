// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const MESSAGE_BUS_SERVER = 'message-bus'
export const DIAGRAM_SERVER = 'diagram'
export const CODEX_BUS_SERVER = 'shanflow-bus'
export const OWN_BUS_SERVER = 'shanflow-own'
export const BROWSER_SERVER = 'shanflow-browser'
export const TERMINAL_SERVER = 'shanflow-terminal'
export const COMPUTER_SERVER = 'shanflow-computer'
export const DIAGRAM_APP_SERVER = 'shanflow-diagram'

export const APP_MCP_SERVERS: ReadonlySet<string> = new Set([
  MESSAGE_BUS_SERVER,
  DIAGRAM_SERVER,
  CODEX_BUS_SERVER,
  OWN_BUS_SERVER,
  BROWSER_SERVER,
  TERMINAL_SERVER,
  DIAGRAM_APP_SERVER,
  COMPUTER_SERVER
])
