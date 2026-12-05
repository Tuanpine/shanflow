// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppState } from '../keymap'
import type { Bindings } from './router'
import { overlayAbove } from '../store/surface-ladder'
import { focusWaitingCard } from '../components/thread/gates/card-keys'
import { tabbables } from '../components/lib/overlay/useModalFocus'

export const REGIONS = ['sidebar', 'thread', 'composer', 'panel'] as const
export type Region = (typeof REGIONS)[number]

const shown = (el: HTMLElement): boolean =>
  !el.closest('[hidden]') && (typeof el.checkVisibility !== 'function' || el.checkVisibility())

function regionRoots(): HTMLElement[] {
  return REGIONS.flatMap((r) => [...document.querySelectorAll<HTMLElement>(`[data-region="${r}"]`)].filter(shown))
}

const nothingFocused = (): boolean => document.activeElement === null || document.activeElement === document.body

export function currentRegion(): Region | null {
  if (nothingFocused()) return 'thread'
  return (document.activeElement!.closest('[data-region]')?.getAttribute('data-region') as Region | undefined) ?? null
}

function focusFirst(candidates: Array<HTMLElement | null | undefined>): void {
  for (const el of candidates) {
    el?.focus()
    if (el && document.activeElement === el) return
  }
}

function enter(root: HTMLElement): void {
  switch (root.getAttribute('data-region') as Region) {
    case 'thread':
      if (focusWaitingCard()) return
      return focusFirst([[...root.querySelectorAll<HTMLElement>('[role="article"]')].pop(), root])
    case 'composer':
      return focusFirst([root.querySelector<HTMLElement>('[contenteditable="true"], textarea'), root])
    case 'sidebar':
      return focusFirst([root.querySelector<HTMLElement>('[role="tree"] [tabindex="0"]'), root])
    case 'panel':
      return focusFirst([tabbables(root)[0], root])
  }
}

export function focusRegion(name: Region): boolean {
  const root = regionRoots().find((r) => r.getAttribute('data-region') === name)
  if (!root) return false
  enter(root)
  return true
}

function currentIndex(roots: HTMLElement[]): number {
  const at = nothingFocused() ? null : document.activeElement!.closest<HTMLElement>('[data-region]')
  if (at) return roots.indexOf(at)
  return nothingFocused() ? roots.findIndex((r) => r.getAttribute('data-region') === 'thread') : -1
}

export function stepRegion(dir: 1 | -1): void {
  const roots = regionRoots()
  if (!roots.length) return
  const at = currentIndex(roots)
  const from = at >= 0 ? at : dir > 0 ? -1 : roots.length
  enter(roots[(from + dir + roots.length) % roots.length]!)
}

const noModal = (s: AppState): boolean => !overlayAbove(s)

export const regionBindings: Bindings<AppState> = {
  'region.next': { when: noModal, run: () => stepRegion(1) },
  'region.prev': { when: noModal, run: () => stepRegion(-1) }
}
