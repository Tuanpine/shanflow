// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { ChangeType, PermissionMode } from '@shared/protocol'
import type { ToolPermissionRequest } from '../ports'
import { shellDanger } from '../tool-danger'
import { arg, decidedDiff, isAppServer } from './step-cards'
import type { ToolDecideParams, ToolDecideResult, ToolRef } from './step-types'

const MAX_LINE = 120

type ToolClass = 'read' | 'edit' | 'command' | 'free' | 'web' | 'app' | 'mcp' | 'unknown'

const CLASS_BY_NAME: Record<string, ToolClass> = {
  view_file: 'read',
  list_directory: 'read',
  search_directory: 'read',
  find_file: 'read',
  skill_lookup: 'read',
  lookup_skill: 'read',
  create_file: 'edit',
  edit_file: 'edit',
  delete_file: 'edit',
  move_file: 'edit',
  run_command: 'command',
  search_web: 'free',
  generate_image: 'free',
  invoke_subagent: 'free',
  ask_question: 'free',
  read_url_content: 'web'
}

function classOf(tool: ToolRef): ToolClass {
  if (tool.serverName) return isAppServer(tool.serverName) ? 'app' : 'mcp'
  return CLASS_BY_NAME[tool.name] ?? 'unknown'
}

export interface DecideCtx {
  mode: PermissionMode
  cwd: string
  roots: readonly string[]
  toolUseId?: string | undefined
}

export type Decision =
  | { kind: 'answer'; answer: ToolDecideResult }
  | { kind: 'card'; request: Omit<ToolPermissionRequest, 'signal'> }

const DENY: Decision = { kind: 'answer', answer: { allow: false } }
const ALLOW: Decision = { kind: 'answer', answer: { allow: true } }

type Verdict = 'allow' | 'card' | 'plan'
type Row = Record<PermissionMode, Verdict>

const ALWAYS: Row = { default: 'allow', acceptEdits: 'allow', plan: 'allow', auto: 'allow', bypass: 'allow' }
const GATED: Row = { default: 'card', acceptEdits: 'card', plan: 'plan', auto: 'allow', bypass: 'allow' }

const POLICY: Record<ToolClass, Row> = {
  read: ALWAYS,
  free: ALWAYS,
  app: ALWAYS,
  edit: { ...GATED, acceptEdits: 'allow' },
  command: GATED,
  web: { ...GATED, plan: 'card' },
  mcp: { ...GATED, auto: 'card' },
  unknown: { ...GATED, auto: 'card' }
}

export function decide(p: ToolDecideParams, ctx: DecideCtx): Decision {
  const cls = classOf(p.tool)
  switch (verdictOf(p.tool, cls, ctx)) {
    case 'plan':
      return DENY
    case 'card':
      return { kind: 'card', request: cardRequest(p, ctx, cls) }
    default:
      return ALLOW
  }
}

function verdictOf(tool: ToolRef, cls: ToolClass, ctx: DecideCtx): Verdict {
  const verdict = POLICY[cls][ctx.mode]
  return cls === 'edit' && ctx.mode === 'acceptEdits' && !inRoots(tool, ctx) ? 'card' : verdict
}

function inRoots(tool: ToolRef, ctx: DecideCtx): boolean {
  const paths = [arg(tool, 'path'), destinationOf(tool)].filter(Boolean).map((p) => resolve(ctx.cwd, p))
  return paths.length > 0 && paths.every((p) => ctx.roots.some((root) => isInside(root, p)))
}

function isInside(root: string, path: string): boolean {
  const rel = relative(root, path)
  return rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

const destinationOf = (tool: ToolRef): string => (typeof tool.args.destination === 'string' ? tool.args.destination : '')

const clip = (text: string): string => (text.length > MAX_LINE ? `${text.slice(0, MAX_LINE - 1)}…` : text)

function hostOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

type CardRequest = Omit<ToolPermissionRequest, 'signal'>
type CardBase = Pick<ToolPermissionRequest, 'toolUseId'>

function cardRequest(p: ToolDecideParams, ctx: DecideCtx, cls: ToolClass): CardRequest {
  const base = ctx.toolUseId ? { toolUseId: ctx.toolUseId } : {}
  switch (cls) {
    case 'command':
      return commandRequest(p.tool, base, ctx.cwd)
    case 'edit':
      return editRequest(p.tool, base, ctx.cwd)
    case 'web': {
      const url = arg(p.tool, 'url')
      const host = hostOf(url)
      return { ...base, toolName: 'WebFetch', input: { url, host }, approval: { approvalKind: 'network', summary: host, detail: clip(url) } }
    }
    default:
      return mcpRequest(p.tool, base)
  }
}

function commandRequest(t: ToolRef, base: CardBase, root: string): CardRequest {
  const command = arg(t, 'command')
  const danger = shellDanger(command)
  const cwd = typeof t.args.Cwd === 'string' ? t.args.Cwd : ''
  const shownCwd = cwd && cwd !== root ? relative(root, cwd) || '.' : undefined
  const approval = { approvalKind: 'command' as const, summary: clip(`$ ${command}`), detail: `$ ${command}`, ...(shownCwd ? { cwd: shownCwd } : {}) }
  return { ...base, toolName: 'Bash', input: { command }, ...(danger ? { danger } : {}), approval }
}

const FILE_OPS: Record<string, { verb: string; changeType?: ChangeType }> = {
  create_file: { verb: 'Write' },
  delete_file: { verb: 'Delete', changeType: 'D' },
  move_file: { verb: 'Move', changeType: 'R' }
}

function editRequest(t: ToolRef, base: CardBase, root: string): CardRequest {
  const op = FILE_OPS[t.name] ?? { verb: 'Edit' }
  const diff = decidedDiff(t, root)
  const file = op.changeType ? { ...diff, changeType: op.changeType } : diff
  const dest = destinationOf(t)
  const detail = dest ? `${file.path} → ${dest}` : file.path
  const approval = { approvalKind: 'fileChange' as const, summary: `${op.verb} ${file.fileName}`, detail, files: [file] }
  return { ...base, toolName: 'agy:fileChange', input: { file_path: arg(t, 'path'), paths: [file.path] }, approval }
}

function mcpRequest(t: ToolRef, base: CardBase): CardRequest {
  const server = t.serverName
  if (!server) return { ...base, toolName: t.name, input: t.args }
  const params = Object.entries(t.args).map(([name, v]) => ({ name, value: clip(typeof v === 'string' ? v : JSON.stringify(v)) }))
  return {
    ...base,
    toolName: `mcp__${server}__${t.name}`,
    input: { server, tool: t.name, args: t.args },
    approval: { approvalKind: 'mcpTool', summary: clip(`${server} · ${t.name}`), detail: `${server} · ${t.name}`, mcp: { server, tool: t.name, params } }
  }
}
