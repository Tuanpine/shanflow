// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  CanUseTool,
  HookCallback,
  HookPermissionDecision,
  Options,
  PostToolUseHookInput,
  PreToolUseHookInput,
  SyncHookJSONOutput
} from '@anthropic-ai/claude-agent-sdk'
import type { AsideLookup } from '@shared/protocol'
import type { AsideStream } from '../ports/aside-fork'
import { ASIDE_TOOL_DENIED, asideOutsideDenied, asideWebDeclined } from '../prompts/aside'
import type { AsideFolders } from './aside-folders'

const WEB_TOOLS: ReadonlySet<string> = new Set(['WebSearch', 'WebFetch'])

const decide = (permissionDecision: HookPermissionDecision, reason?: string): SyncHookJSONOutput => ({
  hookSpecificOutput: {
    hookEventName: 'PreToolUse',
    permissionDecision,
    ...(reason ? { permissionDecisionReason: reason } : {})
  }
})

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase() || null
  } catch {
    return null
  }
}

export function webLookup(tool: string, input: Record<string, unknown>, id: string): AsideLookup | null {
  if (tool === 'WebSearch' && typeof input.query === 'string') {
    return { id, kind: 'search', label: 'web search', target: input.query, state: 'asking' }
  }
  const host = tool === 'WebFetch' && typeof input.url === 'string' ? hostOf(input.url) : null
  return host ? { id, kind: 'site', label: host, target: input.url as string, state: 'asking' } : null
}

const argsOf = (input: unknown): Record<string, unknown> =>
  input && typeof input === 'object' ? (input as Record<string, unknown>) : {}

export class AsideToolPolicy {
  private readonly reading = new Map<string, AsideLookup>()

  public constructor(
    private readonly folders: AsideFolders,
    private readonly stream: () => AsideStream | undefined
  ) {}

  public readonly preToolUse: HookCallback = async (input) => {
    const { tool_name: tool, tool_input: args, tool_use_id: id } = input as PreToolUseHookInput
    if (tool === 'ToolSearch') return decide('allow')
    if (WEB_TOOLS.has(tool)) return decide('ask')
    const check = this.folders.check(tool, argsOf(args))
    if (!check) return decide('deny', ASIDE_TOOL_DENIED)
    if ('outside' in check) return decide('deny', asideOutsideDenied(check.outside))
    this.start({ id, kind: 'file', ...check.read, state: 'reading' })
    return decide('allow')
  }

  public readonly postToolUse: HookCallback = async (input) => {
    const id = (input as PostToolUseHookInput).tool_use_id
    const lookup = this.reading.get(id)
    if (lookup) {
      this.reading.delete(id)
      this.stream()?.onLookup({ ...lookup, state: 'done' })
    }
    return {}
  }

  public readonly canUseTool: CanUseTool = async (tool, input, { toolUseID }) => {
    const lookup = WEB_TOOLS.has(tool) ? webLookup(tool, input, toolUseID) : null
    if (!lookup) return { behavior: 'deny', message: ASIDE_TOOL_DENIED }
    const stream = this.stream()
    if (!stream || !(await stream.approveWeb(lookup))) {
      stream?.onLookup({ ...lookup, state: 'declined' })
      return { behavior: 'deny', message: asideWebDeclined(lookup.kind === 'search' ? 'a web search' : lookup.label) }
    }
    this.start({ ...lookup, state: 'reading' })
    return { behavior: 'allow', updatedInput: input }
  }

  public hooks(): NonNullable<Options['hooks']> {
    return {
      PreToolUse: [{ hooks: [this.preToolUse] }],
      PostToolUse: [{ hooks: [this.postToolUse] }],
      PostToolUseFailure: [{ hooks: [this.postToolUse] }]
    }
  }

  private start(lookup: AsideLookup): void {
    this.reading.set(lookup.id, lookup)
    this.stream()?.onLookup(lookup)
  }
}
