// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ariaChord, type Chord } from '@shared/shortcuts/chord'
import { keyText, platform } from './chords'

export const ESC: Chord = { key: 'Escape' }
export const ENTER: Chord = { key: 'Enter' }

export function ownKeyTip(c: Chord): { 'data-key': string; 'aria-keyshortcuts': string } {
  return { 'data-key': keyText(c), 'aria-keyshortcuts': ariaChord(c, platform()) }
}

export function upDownText(): string {
  const [up, down] = [keyText({ key: 'ArrowUp' }), keyText({ key: 'ArrowDown' })]
  return platform() === 'mac' ? up + down : `${up}/${down}`
}
