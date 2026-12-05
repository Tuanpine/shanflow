// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import { isComposing, isEditableTarget } from './keyboard'

export const MENU_ITEMS = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]'

const usable = (el: HTMLElement): boolean => !el.matches(':disabled') && el.getAttribute('aria-disabled') !== 'true'

export function menuItems(menu: HTMLElement, selector = MENU_ITEMS): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>(selector)].filter(usable)
}

export function focusChecked(menu: HTMLElement, selector = MENU_ITEMS): void {
  const items = menuItems(menu, selector)
  ;(items.find((el) => el.getAttribute('aria-checked') === 'true') ?? items[0])?.focus()
}

export function claim(e: KeyboardEvent): void {
  e.preventDefault()
  e.stopPropagation()
}

const STEPS: Record<string, (i: number, n: number) => number> = {
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowUp: (i, n) => (i < 0 ? n - 1 : (i - 1 + n) % n),
  Home: () => 0,
  End: (_, n) => n - 1
}

const startsWith = (el: HTMLElement, ch: string): boolean =>
  (el.textContent ?? '').trim().toLowerCase().startsWith(ch)

function target(e: KeyboardEvent, items: HTMLElement[]): HTMLElement | undefined {
  const i = items.indexOf(document.activeElement as HTMLElement)
  const n = items.length
  const step = STEPS[e.key]
  if (step) return items[step(i, n)]
  if (e.key.length !== 1 || e.key === ' ' || e.metaKey || e.ctrlKey || e.altKey) return undefined
  const ch = e.key.toLowerCase()
  for (let k = 1; k <= n; k++) {
    const it = items[(i + k) % n]!
    if (startsWith(it, ch)) return it
  }
  return undefined
}

export function roveMenu(e: KeyboardEvent, items: HTMLElement[]): boolean {
  if (e.defaultPrevented || isComposing(e) || items.length === 0) return false
  if (isEditableTarget(e.target) && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return false
  const to = target(e, items)
  if (!to) return false
  claim(e)
  to.focus()
  return true
}

export function menuButtonKeys(e: KeyboardEvent, menu: HTMLElement, close: () => void): void {
  if (e.defaultPrevented || isComposing(e)) return
  if (e.key !== 'Escape') return void roveMenu(e, menuItems(menu))
  claim(e)
  close()
}

export function closeToButton(menu: HTMLElement | null, button: HTMLElement | null, close: () => void): void {
  if (menu?.contains(document.activeElement)) button?.focus()
  close()
}

export function useKeyOpened(shown: boolean, menu: RefObject<HTMLElement | null>): (e: MouseEvent) => void {
  const viaKey = useRef(false)
  useLayoutEffect(() => {
    if (shown && viaKey.current && menu.current) focusChecked(menu.current)
    if (shown) viaKey.current = false
  }, [shown])
  return (e) => {
    viaKey.current = e.detail === 0
  }
}
