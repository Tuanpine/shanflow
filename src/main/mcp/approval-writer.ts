// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpDecision } from '../ports'
import { editLocalSettings, type LocalSettings } from '../project/local-settings'

const ENABLED = 'enabledMcpjsonServers'
const DISABLED = 'disabledMcpjsonServers'

function setListed(settings: LocalSettings, key: string, name: string, listed: boolean): void {
  const rest = (Array.isArray(settings[key]) ? (settings[key] as unknown[]) : []).filter((n) => n !== name)
  const next = listed ? [...rest, name] : rest
  if (next.length) settings[key] = next
  else delete settings[key]
}

export function writeMcpjsonDecision(projectPath: string, name: string, decision: McpDecision): void {
  editLocalSettings(projectPath, (settings) => {
    setListed(settings, ENABLED, name, decision === 'approve')
    setListed(settings, DISABLED, name, decision === 'reject')
  })
}
