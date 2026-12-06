// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../platform/logger'
import { CODEX_BROWSER_GUIDANCE } from '../prompts/browser-guidance'
import { DIAGRAM_GUIDANCE } from '../prompts/diagram-guidance'
import { CODEX_FILE_EDIT_GUIDANCE } from '../prompts/file-edit-guidance'
import { NESTED_SESSIONS_GUIDANCE, OTHER_SESSIONS_GUIDANCE } from '../prompts/nested-sessions-guidance'
import { NEXT_STEP_GUIDANCE } from '../prompts/next-step-guidance'
import { CODEX_PLAN_GUIDANCE } from '../prompts/plan-guidance'
import { CODEX_TERMINAL_GUIDANCE } from '../prompts/terminal-guidance'
import type { ConfigLayer } from './server/protocol/v2/ConfigLayer'
import type { RpcConnection } from './server/rpc'

export interface ThreadInstructions {
  text: string
  layers: ConfigLayer[]
}

export const CODEX_CODE_REVIEW_LINE =
  'When you report a code review, `report_code_review` is the `mcp__shanflow_bus__report_code_review` tool: call it directly, without searching `ALL_TOOLS` for it first, as `await tools.mcp__shanflow_bus__report_code_review({findings: [...]})` in `exec`.'

const BASE_GUIDANCE = `${DIAGRAM_GUIDANCE}\n\n${OTHER_SESSIONS_GUIDANCE}\n\n${NESTED_SESSIONS_GUIDANCE}\n\n${CODEX_BROWSER_GUIDANCE}\n\n${CODEX_TERMINAL_GUIDANCE}\n\n${CODEX_FILE_EDIT_GUIDANCE}\n\n${CODEX_PLAN_GUIDANCE}\n\n${CODEX_CODE_REVIEW_LINE}`

export const CODEX_WRAP_UP_LINE =
  '`wrap_up` is the `mcp__shanflow_bus__wrap_up` tool: call it directly, without searching `ALL_TOOLS` for it first, as `await tools.mcp__shanflow_bus__wrap_up({recap: "..."})` in `exec`.'

export const CODEX_APP_GUIDANCE = `${BASE_GUIDANCE}\n\n${NEXT_STEP_GUIDANCE}\n${CODEX_WRAP_UP_LINE}`

const ADOPTED_INTRO = [
  '## ShanFlow',
  "This thread is also used in ShanFlow, an app that runs Codex, and instructions earlier in it may come from another Codex client. In turns where the mcp__shanflow_bus tools are available you are in ShanFlow: what follows applies there, over that client's instructions on the same things.",
  "- Another client's thread tools, such as send_message_to_thread or handoff_thread, don't exist in ShanFlow: another session is messaged with send_message_to_session (mcp__shanflow_bus)."
].join('\n')

const appGuidance = (nextStepsOff: boolean): string => (nextStepsOff ? BASE_GUIDANCE : CODEX_APP_GUIDANCE)

export const adoptedGuidance = (nextStepsOff: boolean): string => `${ADOPTED_INTRO}\n\n${appGuidance(nextStepsOff)}`

const READ_TIMEOUT_MS = 5_000

const log = logger('codex/instructions')

export class DeveloperInstructions {
  private warned = false

  public async forThread(rpc: RpcConnection, cwd: string, nextStepsOff = false): Promise<ThreadInstructions> {
    const layers = await this.readLayers(rpc, cwd)
    const own = effectiveInstructions(layers)
    const app = appGuidance(nextStepsOff)
    return { text: own === undefined ? app : `${own}\n\n${app}`, layers }
  }

  private async readLayers(rpc: RpcConnection, cwd: string): Promise<ConfigLayer[]> {
    try {
      const read = await rpc.request('config/read', { cwd, includeLayers: true }, { timeoutMs: READ_TIMEOUT_MS })
      return read.layers ?? []
    } catch (err) {
      if (!this.warned) log.warn(`config/read failed, so the app's guidance goes out alone and no MCP tool is offered "always": ${err instanceof Error ? err.message : String(err)}`)
      this.warned = true
      return []
    }
  }
}

export function effectiveInstructions(layers: ConfigLayer[]): string | undefined {
  for (const layer of layers) {
    if (layer.disabledReason && layer.name.type !== 'project') continue
    const value = instructionsOf(layer.config)
    if (value !== undefined) return value.trim() === '' ? undefined : value
  }
  return undefined
}

function instructionsOf(config: ConfigLayer['config']): string | undefined {
  if (typeof config !== 'object' || config === null || Array.isArray(config)) return undefined
  const value = config['developer_instructions']
  return typeof value === 'string' ? value : undefined
}
