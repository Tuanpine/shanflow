// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, type FocusEvent, type KeyboardEvent, type MouseEvent, type RefObject } from 'react'
import { escToComposer, focusComposer } from '../../lib/composerRecovery'
import { isComposing, isFieldTarget, pickDigit } from '../../lib/keyboard'

const WAITING_CARD = '[data-card="waiting"]'
const SAFE_CHOICE = '[data-card-safe]'
const CHOICES = '[data-card-choice]'
const ROVING = '[data-card-opt], [data-card-safe]'
const SUBMIT = '[data-card-submit]'

type Mark = 'safe' | 'lasting' | 'submit'

export interface ChoiceAttrs {
  'data-card-choice': ''
  'data-card-opt'?: number
  'data-card-safe'?: ''
  'data-card-lasting'?: ''
  'data-card-submit'?: ''
  'aria-keyshortcuts'?: string
  tabIndex?: number
}

export function cardChoice(n: number | undefined, mark?: Mark): ChoiceAttrs {
  return {
    'data-card-choice': '',
    ...(n === undefined ? {} : { 'data-card-opt': n, tabIndex: -1 }),
    ...(n !== undefined && n < 10 ? { 'aria-keyshortcuts': String(n) } : {}),
    ...(mark === 'safe' ? { 'data-card-safe': '', tabIndex: 0 } : {}),
    ...(mark === 'lasting' ? { 'data-card-lasting': '' } : {}),
    ...(mark === 'submit' ? { 'data-card-submit': '' } : {})
  }
}

export type OwnKeys = (e: KeyboardEvent<HTMLElement>) => boolean

export interface CardRootAttrs {
  'data-card'?: 'waiting'
  tabIndex?: number
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void
  onFocus?: (e: FocusEvent<HTMLElement>) => void
  onClick?: (e: MouseEvent<HTMLElement>) => void
}

export function cardKeys(own?: OwnKeys): CardRootAttrs {
  return {
    'data-card': 'waiting',
    tabIndex: -1,
    onKeyDown: (e) => onCardKey(e, own),
    onFocus: rove,
    onClick: onCardClick
  }
}

export function focusWaitingCard(): boolean {
  const card = document.querySelector<HTMLElement>(`.thread ${WAITING_CARD}`)
  if (!card) return false
  const safe = card.querySelector<HTMLElement>(SAFE_CHOICE) ?? card
  safe.focus()
  return true
}

let acting: Element | null = null

export function settleAct(card: Element | null): void {
  if (acting === card) acting = null
}

export function useFocusOnAct(ref: RefObject<HTMLElement | null>, when: boolean): void {
  useEffect(() => {
    const el = ref.current
    if (when && el && acting?.contains(el)) el.focus({ preventScroll: true })
  }, [when])
}

function onCardClick(e: MouseEvent<HTMLElement>): void {
  if ((e.target as Element).closest(CHOICES)) focusComposer()
  else acting = e.currentTarget
}

function rove(e: FocusEvent<HTMLElement>): void {
  const t = e.target
  if (!t.matches(ROVING)) return
  for (const b of e.currentTarget.querySelectorAll<HTMLElement>(ROVING)) b.tabIndex = b === t ? 0 : -1
}

function onCardKey(e: KeyboardEvent<HTMLElement>, own: OwnKeys | undefined): void {
  if (e.defaultPrevented || isComposing(e)) return
  acting = e.currentTarget
  if (e.key === 'Escape') return esc(e)
  if (e.key === 'Tab') return tabToChoice(e)
  if (own?.(e)) return
  if (e.key === 'Enter') return enter(e)
  if (isFieldTarget(e.target)) return
  const digit = pickDigit(e)
  if (digit !== undefined)
    return pick(e, e.currentTarget.querySelector(`[aria-keyshortcuts="${digit}"]:not(:disabled)`))
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !hasMods(e)) move(e)
}

function esc(e: KeyboardEvent<HTMLElement>): void {
  e.preventDefault()
  if (!clearField(e.target)) escToComposer()
}

function clearField(t: EventTarget): boolean {
  if (!isTextField(t) || !t.value) return false
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(t), 'value')!.set!.call(t, '')
  t.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}

function tabToChoice(e: KeyboardEvent<HTMLElement>): void {
  const t = e.target as HTMLElement
  if (e.shiftKey || !isTextField(t)) return
  const stops = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(`${CHOICES}, input, textarea, select, button, [tabindex]`)
  ]
  const next = stops.slice(stops.indexOf(t) + 1).find(isStop)
  if (!next?.matches(CHOICES)) return
  e.preventDefault()
  next.focus()
}

function enter(e: KeyboardEvent<HTMLElement>): void {
  const t = e.target as HTMLElement
  if (t.matches(CHOICES)) {
    e.preventDefault()
    if (!hasMods(e) && !isLasting(t)) t.click()
    return
  }
  const submit = e.currentTarget.querySelector<HTMLButtonElement>(SUBMIT)
  if (!submit || hasMods(e) || !(isTextField(t) || t.hasAttribute('aria-pressed') || t === e.currentTarget)) return
  e.preventDefault()
  if (!submit.disabled) submit.click()
}

function pick(e: KeyboardEvent<HTMLElement>, b: HTMLElement | null): void {
  if (!b) return
  e.preventDefault()
  b.focus()
  if (!isLasting(b)) b.click()
}

function move(e: KeyboardEvent<HTMLElement>): void {
  e.preventDefault()
  const choices = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(CHOICES)].filter((b) => !b.disabled)
  const i = choices.indexOf(document.activeElement as HTMLButtonElement)
  const next = e.key === 'ArrowDown' ? i + 1 : i - 1
  choices[Math.min(choices.length - 1, Math.max(0, next))]?.focus()
}

const isLasting = (b: HTMLElement): boolean => b.hasAttribute('data-card-lasting')
const hasMods = (e: KeyboardEvent<HTMLElement>): boolean => e.metaKey || e.ctrlKey || e.altKey || e.shiftKey
const isTextField = (t: EventTarget | null): t is HTMLInputElement | HTMLTextAreaElement =>
  t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type !== 'checkbox' && t.type !== 'radio')
const isStop = (el: HTMLElement): boolean =>
  !(el as HTMLButtonElement).disabled && (el.tabIndex >= 0 || el.matches(CHOICES))
