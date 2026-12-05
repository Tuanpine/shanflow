// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { chordMatches, fromDomEvent, type KeyInput } from '@shared/shortcuts/chord'
import { SHORTCUTS, chordsFor } from '@shared/shortcuts/registry'
import { platform } from '../components/lib/chords'
import { isAltGraph, isComposing } from '../components/lib/keyboard'
import { trace } from '../components/lib/trace'

const log = trace('app')

export interface Binding<S> {
  when?: (s: S) => boolean
  scoped?: boolean
  run: (s: S, e?: KeyboardEvent) => void
}

export type Bindings<S> = Readonly<Record<string, Binding<S>>>

export interface RouterSpec<S> {
  bindings: Bindings<S>
  state: () => S
  escape?: ((e: KeyboardEvent, s: S) => void) | undefined
}

export function commandFor<S>(bindings: Bindings<S>, press: KeyInput): string | undefined {
  const p = platform()
  return SHORTCUTS.find((d) => bindings[d.id] !== undefined && chordsFor(d, p).some((c) => chordMatches(c, press, p)))?.id
}

export class KeyRouter<S> {
  public constructor(private readonly spec: RouterSpec<S>) {}

  public dispatch(e: KeyboardEvent, s: S = this.spec.state()): void {
    if (e.defaultPrevented || isComposing(e) || isAltGraph(e)) return
    if (e.key === 'Escape') return this.spec.escape?.(e, s)
    const id = commandFor(this.spec.bindings, fromDomEvent(e))
    if (!id) return
    const b = this.spec.bindings[id]!
    const runs = !b.when || b.when(s)
    if (runs || !b.scoped) e.preventDefault()
    log('chord', { id, runs })
    if (runs) b.run(s, e)
  }

  public run(id: string, s: S = this.spec.state()): boolean {
    const b = this.spec.bindings[id]
    const runs = !!b && (!b.when || b.when(s))
    log('command', { id, runs })
    if (runs) b?.run(s)
    return runs
  }

  public install(): () => void {
    const onKey = (e: KeyboardEvent): void => this.dispatch(e)
    window.addEventListener('keydown', onKey)
    active = this
    return () => {
      window.removeEventListener('keydown', onKey)
      if (active === this) active = undefined
    }
  }
}

let active: { run(id: string): boolean } | undefined

export function runCommand(id: string): boolean {
  return active?.run(id) ?? false
}
