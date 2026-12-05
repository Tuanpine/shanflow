// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { PermissionMode, PromptImage, ThinkingMode } from '@shared/protocol'
import { logger } from '../platform/logger'
import type { StartTurnParams } from '../ports'
import { FAST_TIER } from './models'
import type { JsonValue } from './server/protocol/serde_json/JsonValue'
import type { ApprovalsReviewer } from './server/protocol/v2/ApprovalsReviewer'
import type { AskForApproval } from './server/protocol/v2/AskForApproval'
import type { SandboxMode } from './server/protocol/v2/SandboxMode'
import type { SandboxPolicy } from './server/protocol/v2/SandboxPolicy'
import type { TurnStartParams } from './server/protocol/v2/TurnStartParams'
import type { UserInput } from './server/protocol/v2/UserInput'

export interface CodexTurnTuple {
  approvalPolicy: AskForApproval
  approvalsReviewer: ApprovalsReviewer
  sandbox: SandboxMode
  sandboxPolicy: SandboxPolicy
}

export interface WireChoice {
  model: string | undefined
  efforts: string[] | undefined
  fast: boolean
}

export type TurnRequestInput = Pick<
  StartTurnParams,
  'prompt' | 'images' | 'permissionMode' | 'thinking' | 'cwd' | 'additionalDirectories' | 'network' | 'fastMode'
>

const log = logger('codex/options')

const WIRE_EFFORT: Record<ThinkingMode, string> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  extra: 'xhigh',
  max: 'high',
  ultra: 'ultra'
}

const CLAMP_LADDER = ['minimal', 'low', 'medium', 'high', 'xhigh', 'ultra']

const READ_ONLY: CodexTurnTuple = {
  approvalPolicy: 'on-request',
  approvalsReviewer: 'user',
  sandbox: 'read-only',
  sandboxPolicy: { type: 'readOnly', networkAccess: false }
}

const FULL_ACCESS: CodexTurnTuple = {
  approvalPolicy: 'never',
  approvalsReviewer: 'user',
  sandbox: 'danger-full-access',
  sandboxPolicy: { type: 'dangerFullAccess' }
}

export function modeTuple(mode: PermissionMode, writableRoots: string[], network = false): CodexTurnTuple {
  switch (mode) {
    case 'default':
    case 'plan':
      return { ...READ_ONLY, sandboxPolicy: { type: 'readOnly', networkAccess: network } }
    case 'acceptEdits':
      return workspaceWrite(writableRoots, 'user', network)
    case 'auto':
      return workspaceWrite(writableRoots, 'auto_review', network)
    case 'bypass':
      return { ...FULL_ACCESS, sandboxPolicy: { ...FULL_ACCESS.sandboxPolicy } }
  }
}

function workspaceWrite(writableRoots: string[], approvalsReviewer: ApprovalsReviewer, network: boolean): CodexTurnTuple {
  return {
    approvalPolicy: 'on-request',
    approvalsReviewer,
    sandbox: 'workspace-write',
    sandboxPolicy: {
      type: 'workspaceWrite',
      writableRoots: [...writableRoots],
      networkAccess: network,
      excludeTmpdirEnvVar: false,
      excludeSlashTmp: false
    }
  }
}

type RunPaths = Pick<StartTurnParams, 'cwd' | 'additionalDirectories'>

export function canonicalPaths<P extends RunPaths>(p: P): P {
  const dirs = p.additionalDirectories
  return { ...p, cwd: realpathOr(p.cwd), ...(dirs ? { additionalDirectories: dirs.map(realpathOr) } : {}) }
}

export function turnTuple(p: Pick<StartTurnParams, 'permissionMode' | 'cwd' | 'additionalDirectories' | 'network'>): CodexTurnTuple {
  return modeTuple(p.permissionMode, [p.cwd, ...(p.additionalDirectories ?? [])], p.network === 'on')
}

export function userInput(prompt: string, images: PromptImage[] | undefined): UserInput[] {
  const urls = (images ?? []).map((i) => ({ type: 'image' as const, url: `data:${i.mediaType};base64,${i.data}` }))
  return [{ type: 'text', text: prompt, text_elements: [] }, ...urls]
}

export function turnStartParams(threadId: string, p: TurnRequestInput, wire: WireChoice): TurnStartParams {
  const tuple = turnTuple(p)
  return {
    threadId,
    input: userInput(p.prompt, p.images),
    ...(wire.model !== undefined ? { model: wire.model } : {}),
    effort: clampEffort(wireEffort(p.thinking), wire.efforts),
    summary: 'auto',
    approvalPolicy: tuple.approvalPolicy,
    approvalsReviewer: tuple.approvalsReviewer,
    sandboxPolicy: tuple.sandboxPolicy,
    ...turnTier(p, wire)
  }
}

function turnTier(p: TurnRequestInput, wire: WireChoice): Pick<TurnStartParams, 'serviceTierForTurn'> {
  return wire.fast ? { serviceTierForTurn: p.fastMode ? FAST_TIER : 'default' } : {}
}

export function wireEffort(thinking: ThinkingMode): string {
  return WIRE_EFFORT[thinking]
}

export function clampEffort(effort: string, supported: string[] | undefined): string {
  if (!supported?.length || supported.includes(effort)) return effort
  const rung = CLAMP_LADDER.indexOf(effort)
  const offered = CLAMP_LADDER.filter((e) => supported.includes(e))
  const below = offered.filter((e) => CLAMP_LADDER.indexOf(e) < rung)
  return below.at(-1) ?? offered[0] ?? effort
}

export function threadConfig(cwd: string, additionalDirectories: string[]): Record<string, JsonValue> {
  return {
    projects: Object.fromEntries(trustRoots(cwd).map((root) => [root, { trust_level: 'trusted' }])),
    'tools.update_plan.enabled': true,
    'sandbox_workspace_write.writable_roots': [...additionalDirectories],
    'features.default_mode_request_user_input': true,
    'features.request_permissions_tool': true,
    'features.network_proxy': false,
    'features.tool_call_mcp_elicitation': true,
    'features.exec_permission_approvals': false
  }
}

const trustRootCache = new Map<string, string[]>()

export function trustRoots(cwd: string): string[] {
  let roots = trustRootCache.get(cwd)
  if (!roots) {
    roots = resolveTrustRoots(cwd)
    trustRootCache.set(cwd, roots)
  }
  return [...roots]
}

function resolveTrustRoots(cwd: string): string[] {
  const start = realpathOr(cwd)
  for (let dir = start; ; dir = dirname(dir)) {
    const dotGit = join(dir, '.git')
    const kind = entryKind(dotGit)
    if (kind === 'dir') return [dir]
    if (kind === 'file') return linkedWorktreeRoots(dotGit, dir)
    if (dirname(dir) === dir) return [start]
  }
}

function linkedWorktreeRoots(dotGitFile: string, worktreeTop: string): string[] {
  try {
    const gitdirLine = /^gitdir:\s*(.+)$/m.exec(readFileSync(dotGitFile, 'utf8'))?.[1]
    if (!gitdirLine) throw new Error('no gitdir line')
    const gitdir = resolve(worktreeTop, gitdirLine.trim())
    const commonDir = resolve(gitdir, readFileSync(join(gitdir, 'commondir'), 'utf8').trim())
    const mainRoot = realpathSync(dirname(commonDir))
    return mainRoot === worktreeTop ? [mainRoot] : [mainRoot, worktreeTop]
  } catch (err) {
    log.warn(`trust root of ${worktreeTop}: ${err instanceof Error ? err.message : String(err)}; trusting the worktree only`)
    return [worktreeTop]
  }
}

function entryKind(path: string): 'dir' | 'file' | undefined {
  try {
    const stat = statSync(path)
    if (stat.isDirectory()) return 'dir'
    return stat.isFile() ? 'file' : undefined
  } catch {
    return undefined
  }
}

function realpathOr(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return resolve(path)
  }
}
