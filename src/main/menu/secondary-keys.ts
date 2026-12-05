// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { chordMatches, keyPlatform } from '@shared/shortcuts/chord'
import { SHORTCUTS, chordsFor } from '@shared/shortcuts/registry'
import type { KeyPress } from '../windows/accel'
import type { WindowKind } from './app-menu'
import { commandTarget } from './menu-target'

export function appChordIn(
  kind: Exclude<WindowKind, 'main'>,
  input: KeyPress,
  platform: NodeJS.Platform = process.platform
): string | undefined {
  if (input.type !== 'keyDown') return undefined
  const p = keyPlatform(platform)
  const press = { key: input.key, code: input.code, meta: input.meta, ctrl: input.control, shift: input.shift, alt: input.alt }
  const named = SHORTCUTS.filter((d) => chordsFor(d, p).some((c) => chordMatches(c, press, p)))
  if (named.some((d) => commandTarget(d.id, kind) === 'focused')) return undefined
  return named.find((d) => d.router)?.id
}
