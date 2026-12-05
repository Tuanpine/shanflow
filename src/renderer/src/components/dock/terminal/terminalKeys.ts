// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { copyText } from '../../lib/clipboard'
import { keyLetter } from '../../lib/keyboard'

export interface TermKeysTarget {
  hasSelection(): boolean
  getSelection(): string
  clear(): void
  selectAll(): void
  input(data: string, wasUserInput?: boolean): void
}

const LINE_KEYS: Readonly<Record<string, string>> = { ArrowLeft: '\x01', ArrowRight: '\x05', Backspace: '\x15' }

export function macTerminalKey(e: KeyboardEvent, term: TermKeysTarget): boolean {
  if (e.type !== 'keydown' || !e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return true
  const line = LINE_KEYS[e.key]
  const letter = keyLetter(e)
  if (!line && letter !== 'k' && letter !== 'a') return true
  e.preventDefault()
  if (line) term.input(line, true)
  else if (letter === 'k') term.clear()
  else if (letter === 'a') term.selectAll()
  return false
}

export function windowsTerminalKey(e: KeyboardEvent, term: TermKeysTarget): boolean {
  if (e.type !== 'keydown' || !e.ctrlKey || e.altKey || e.metaKey) return true
  const key = keyLetter(e)
  if (key === 'v') return false
  if (key !== 'c') return true
  if (!e.shiftKey) return !term.hasSelection()
  e.preventDefault()
  if (term.hasSelection()) void copyText(term.getSelection())
  return false
}
