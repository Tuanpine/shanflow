// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState, type RefObject } from 'react'

export const TABBABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])'
const FIELD = 'input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"]'
const COMPOSER = '.composer-wrap [contenteditable="true"]'
const DIALOG = '[role="dialog"], [role="alertdialog"]'

const shown = (el: HTMLElement): boolean =>
  !el.closest('[hidden]') && (typeof el.checkVisibility !== 'function' || el.checkVisibility())

export const tabbables = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(shown)

const focusLost = (): boolean => document.activeElement === null || document.activeElement === document.body

export type FocusMode = 'modal' | 'inline' | 'off'

interface Opener {
  el: HTMLElement
  visible: boolean
}

function readOpener(mode: FocusMode): Opener | null {
  const el = document.activeElement
  if (mode === 'off' || !(el instanceof HTMLElement) || el === document.body) return null
  return { el, visible: el.matches(':focus-visible') }
}

function enter(root: HTMLElement): void {
  if (root.contains(document.activeElement)) return
  const field = [...root.querySelectorAll<HTMLElement>(FIELD)].find(shown)
  ;(field ?? root).focus()
}

function wrapTarget(root: HTMLElement, items: HTMLElement[], back: boolean): HTMLElement | null {
  const at = document.activeElement
  if (!root.contains(at) || at === root) return back ? items[items.length - 1]! : items[0]!
  if (back && at === items[0]) return items[items.length - 1]!
  if (!back && at === items[items.length - 1]) return items[0]!
  return null
}

function trapTab(root: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
  const items = tabbables(root)
  const to = items.length ? wrapTarget(root, items, e.shiftKey) : root
  if (!to) return
  e.preventDefault()
  to.focus()
}

export function useModalFocus(ref: RefObject<HTMLElement | null>, mode: FocusMode = 'modal'): void {
  const [opener] = useState(() => readOpener(mode))
  useEffect(() => {
    if (mode === 'off') return
    const root = ref.current!
    if (mode === 'modal') enter(root)
    const onKey = (e: KeyboardEvent): void => trapTab(root, e)
    if (mode === 'modal') root.addEventListener('keydown', onKey)
    const keep = new MutationObserver(() => focusLost() && root.focus())
    if (mode === 'modal') keep.observe(root, { childList: true, subtree: true })
    const home = root.parentElement?.closest<HTMLElement>(DIALOG) ?? null
    return () => {
      keep.disconnect()
      root.removeEventListener('keydown', onKey)
      if (!focusLost()) return
      if (opener?.el.isConnected && (!home || home.contains(opener.el))) opener.el.focus({ focusVisible: opener.visible })
      else if (home?.isConnected) home.focus()
      else if (mode === 'modal') document.querySelector<HTMLElement>(COMPOSER)?.focus()
    }
  }, [ref, mode, opener])
}
