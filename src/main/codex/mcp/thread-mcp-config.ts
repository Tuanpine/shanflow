// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_SERVER, CODEX_BUS_SERVER, COMPUTER_SERVER, TERMINAL_SERVER } from '../../app-mcp-names'
import type { AppToolEndpoint, AppToolLease } from '../../ports'
import type { JsonValue } from '../server/protocol/serde_json/JsonValue'

export function appToolsConfig(lease: AppToolLease, nextStepsOff = false): Record<string, JsonValue> {
  const browser = lease.endpointFor(BROWSER_SERVER)
  const terminal = lease.endpointFor(TERMINAL_SERVER)
  const computer = lease.endpointFor(COMPUTER_SERVER)
  return {
    ...busServerConfig(lease.endpoint, nextStepsOff),
    ...(browser ? browserServerConfig(browser) : {}),
    ...(terminal ? terminalServerConfig(terminal) : {}),
    ...(computer ? computerServerConfig(computer) : {})
  }
}

export function busServerConfig(endpoint: AppToolEndpoint, nextStepsOff = false): Record<string, JsonValue> {
  return {
    [`mcp_servers.${CODEX_BUS_SERVER}`]: {
      url: endpoint.url,
      http_headers: { ...endpoint.headers },
      enabled: true,
      required: false,
      startup_timeout_sec: 10,
      tool_timeout_sec: 86_400,
      omit_tools_from: ['deferred'],
      tools: {
        send_message_to_session: { approval_mode: 'approve' },
        start_session: { approval_mode: 'approve' },
        list_schedules: { approval_mode: 'approve' },
        save_schedule: { approval_mode: 'approve' },
        delete_schedule: { approval_mode: 'approve' },
        wrap_up: { approval_mode: 'approve' },
        report_code_review: { approval_mode: 'approve' }
      },
      disabled_tools: ['update_plan', ...(nextStepsOff ? ['wrap_up'] : [])]
    }
  }
}

export function browserServerConfig(endpoint: AppToolEndpoint): Record<string, JsonValue> {
  return selfGatedServer(BROWSER_SERVER, endpoint)
}

export function terminalServerConfig(endpoint: AppToolEndpoint): Record<string, JsonValue> {
  return selfGatedServer(TERMINAL_SERVER, endpoint)
}

export function computerServerConfig(endpoint: AppToolEndpoint): Record<string, JsonValue> {
  return selfGatedServer(COMPUTER_SERVER, endpoint)
}

function selfGatedServer(name: string, endpoint: AppToolEndpoint): Record<string, JsonValue> {
  return {
    [`mcp_servers.${name}`]: {
      url: endpoint.url,
      http_headers: { ...endpoint.headers },
      enabled: true,
      required: false,
      startup_timeout_sec: 10,
      tool_timeout_sec: 86_400,
      default_tools_approval_mode: 'approve'
    }
  }
}
