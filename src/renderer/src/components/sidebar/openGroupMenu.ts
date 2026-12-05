// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { useStore } from '../../store'
import { revealSession } from '../../session-nav'

type AppState = ReturnType<typeof useStore.getState>

const press = (el: HTMLElement, key: string, shiftKey = false): boolean =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }))

export function openGroupMenu(s: AppState): void {
  revealSession(s, (row) => {
    press(row, 'F10', true)
    requestAnimationFrame(() => {
      const trigger = document.querySelector<HTMLElement>('.rail-submenu[aria-label="Move to group"]')?.previousElementSibling
      if (!(trigger instanceof HTMLElement)) return
      trigger.focus()
      press(trigger, 'ArrowRight')
    })
  })
}
