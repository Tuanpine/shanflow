// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionItem } from '../units'

export interface Seam {
  word: string
  path?: string | undefined
  name?: string | undefined
}

const leaf = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() ?? p

const quotedPath = (output: string): string | undefined => output.match(/“([^”]+)”/)?.[1]

export function seamForAction(item: ActionItem): Seam | null {
  const { card } = item
  if (card.name === 'Plan mode') return { word: 'Entered plan mode' }
  const word =
    card.tool === 'EnterWorktree' ? 'Entered worktree' : card.tool === 'ExitWorktree' ? 'Left worktree' : null
  if (!word) return null
  const path = quotedPath(item.output)
  if (path) return { word, path, name: leaf(path) }
  const asked = card.tool === 'EnterWorktree' ? card.subtitle.trim() : ''
  return asked && asked !== 'a worktree' ? { word, name: leaf(asked) } : { word }
}
