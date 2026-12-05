// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { isComposing, isEditableTarget } from '../lib/keyboard'

const ITEM = '[role="treeitem"]'
const TYPE_AHEAD_MS = 500

export function visibleRows(tree: HTMLElement): HTMLElement[] {
  return [...tree.querySelectorAll<HTMLElement>(ITEM)].filter((r) => !r.closest('.proj:not(.open) > .proj-sessions'))
}

const level = (r: HTMLElement | undefined): number => Number(r?.getAttribute('aria-level') ?? 0)
const rowName = (r: HTMLElement): string =>
  (r.querySelector('.s-title, .pname, .gname')?.textContent ?? '').trim().toLowerCase()

function settle(tree: HTMLElement): HTMLElement | undefined {
  const rows = visibleRows(tree)
  const focused = document.activeElement
  const stop = rows.find((r) => r === focused) ?? rows.find((r) => r.getAttribute('aria-selected') === 'true') ?? rows[0]
  for (const r of tree.querySelectorAll<HTMLElement>(ITEM)) r.tabIndex = r === stop ? 0 : -1
  return stop
}

const toggle = (row: HTMLElement): void => (row.querySelector<HTMLElement>('[data-fold]') ?? row).click()

function expandOrEnter(row: HTMLElement, rows: HTMLElement[]): HTMLElement | undefined {
  const expanded = row.getAttribute('aria-expanded')
  if (expanded === 'false') toggle(row)
  const next = rows[rows.indexOf(row) + 1]
  return expanded === 'true' && level(next) > level(row) ? next : undefined
}

function collapseOrLeave(row: HTMLElement, rows: HTMLElement[]): HTMLElement | undefined {
  if (row.getAttribute('aria-expanded') === 'true') {
    toggle(row)
    return undefined
  }
  return rows.slice(0, rows.indexOf(row)).reverse().find((r) => level(r) < level(row))
}

function moveFor(key: string, row: HTMLElement, rows: HTMLElement[]): HTMLElement | null | undefined {
  const i = rows.indexOf(row)
  const moves: Record<string, () => HTMLElement | undefined> = {
    ArrowDown: () => rows[i + 1],
    ArrowUp: () => rows[i - 1],
    Home: () => rows[0],
    End: () => rows.at(-1),
    ArrowRight: () => expandOrEnter(row, rows),
    ArrowLeft: () => collapseOrLeave(row, rows),
    Enter: () => void row.click()
  }
  return Object.hasOwn(moves, key) ? (moves[key]!() ?? null) : undefined
}

function rowOf(e: KeyboardEvent<HTMLElement>): HTMLElement | null {
  const t = e.target as HTMLElement
  if (e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(t)) return null
  return t.matches(ITEM) && e.currentTarget.contains(t) ? t : null
}

function findTyped(typed: string, row: HTMLElement, rows: HTMLElement[]): HTMLElement | undefined {
  const q = /^(.)\1+$/.test(typed) ? typed[0]! : typed
  const from = rows.indexOf(row) + (q.length === 1 ? 1 : 0)
  const order = [...rows.slice(from), ...rows.slice(0, from)]
  return order.find((r) => rowName(r).startsWith(q))
}

export function useSessionTree() {
  const ref = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: '', at: 0 })

  useEffect(() => {
    const tree = ref.current!
    settle(tree)
    const watch = new MutationObserver(() => settle(tree))
    watch.observe(tree, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-expanded'] })
    return () => watch.disconnect()
  }, [])

  const typeAhead = (key: string, row: HTMLElement, rows: HTMLElement[]): HTMLElement | null => {
    const now = Date.now()
    const prev = now - typed.current.at > TYPE_AHEAD_MS ? '' : typed.current.text
    typed.current = { text: prev + key.toLowerCase(), at: now }
    return findTyped(typed.current.text, row, rows) ?? null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const row = rowOf(e)
    if (!row) return
    const rows = visibleRows(e.currentTarget)
    const printable = e.key.length === 1 && e.key !== ' '
    const to = printable ? typeAhead(e.key, row, rows) : moveFor(e.key, row, rows)
    if (to === undefined) return
    e.preventDefault()
    to?.focus()
  }

  const sync = (): void => void settle(ref.current!)
  const focus = (): void => settle(ref.current!)?.focus()
  return { ref, onKeyDown, onFocus: sync, onBlur: sync, focus }
}
