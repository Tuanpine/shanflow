// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { COMPUTER_TOOL_PREFIX as PREFIX } from '@shared/tool-kind'

type Input = Record<string, unknown>

const MAX_TITLE = 60
const MAX_TEXT = 40

export function isComputerTool(toolName: string): boolean {
  return toolName.startsWith(PREFIX)
}

export const computerLabel = (toolName: string): string | undefined => (isComputerTool(toolName) ? 'Computer' : undefined)

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

const num = (v: unknown): string => (typeof v === 'number' ? String(v) : '?')

const clip = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1)}…` : s)

const at = (i: Input, x = 'x', y = 'y'): string => `${num(i[x])}, ${num(i[y])}`

const CLICK: Record<string, string> = { 2: 'Double-click', 3: 'Triple-click' }

function clickRow(i: Input): string {
  const word = CLICK[String(i.count)] ?? 'Click'
  const button = str(i.button)
  return `${button === 'right' || button === 'middle' ? `${button[0]!.toUpperCase()}${button.slice(1)}-click` : word} · ${at(i)}`
}

const ROWS: Record<string, (i: Input) => string> = {
  request_access: (i) => `Allow apps · ${Array.isArray(i.apps) ? i.apps.filter((a) => typeof a === 'string').join(', ') : ''}`,
  list_apps: () => 'Apps',
  open_app: (i) => `Open · ${str(i.app)}`,
  screenshot: () => 'Screenshot',
  click: clickRow,
  move: (i) => `Move · ${at(i)}`,
  drag: (i) => `Drag · ${at(i, 'from_x', 'from_y')} → ${at(i, 'to_x', 'to_y')}`,
  scroll: (i) => `Scroll · ${at(i)}`,
  type: (i) => `Type · ${clip(str(i.text), MAX_TEXT)}`,
  key: (i) => `Key · ${str(i.combo)}`
}

export function computerSubtitle(toolName: string, input: Input): string | undefined {
  if (!isComputerTool(toolName)) return undefined
  const row = ROWS[toolName.slice(PREFIX.length)]
  return row && clip(row(input), MAX_TITLE)
}
