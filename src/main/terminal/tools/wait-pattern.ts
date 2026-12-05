// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { terminalError } from './errors'

const TOKEN = /\\.|\[(?:\\.|[^\]\\])*\]|\(\??|./gs
const REPEATS = new Set(['*', '+', '{'])
const VARIES = new Set(['*', '+', '{', '?', '|'])

export function backtracksBadly(source: string): boolean {
  const open: boolean[] = []
  let afterVaryingGroup = false
  for (const [token] of source.matchAll(TOKEN)) {
    if (afterVaryingGroup && REPEATS.has(token)) return true
    afterVaryingGroup = token === ')' && open.pop() === true
    if (token.startsWith('(')) open.push(false)
    else if (open.length > 0 && (afterVaryingGroup || VARIES.has(token))) open[open.length - 1] = true
  }
  return false
}

export function waitPattern(source: string): RegExp {
  let pattern: RegExp
  try {
    pattern = new RegExp(source)
  } catch (e) {
    throw terminalError.badInput(`wait_for is not a valid regular expression: ${e instanceof Error ? e.message : String(e)}`)
  }
  if (backtracksBadly(source))
    throw terminalError.badInput('wait_for repeats a group that itself repeats or has alternatives, which can stall the app. Simplify it.')
  return pattern
}
