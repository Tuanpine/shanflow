// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { focusComposer } from '../lib/composerRecovery'
import { isComposing, pickDigit } from '../lib/keyboard'
import { claim, focusChecked, menuItems, roveMenu } from '../lib/menu-nav'

const RADIO = '[role="menuitemradio"]'

export function usePillMenu(shown: boolean, close: () => void, byKey = false) {
  const menuRef = useRef<HTMLDivElement>(null)
  const viaKey = useRef(false)

  useLayoutEffect(() => {
    if (!shown) return
    const menu = menuRef.current!
    const keyed = viaKey.current || byKey
    viaKey.current = false
    if (keyed) focusChecked(menu)
    return () => {
      const now = document.activeElement
      if (keyed && (now === document.body || menu.contains(now))) focusComposer()
    }
  }, [shown])

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || isComposing(e)) return
    if (e.key === 'Escape') {
      claim(e)
      close()
      return focusComposer()
    }
    const digit = pickDigit(e)
    const radio = digit ? menuItems(menuRef.current!, RADIO)[digit - 1] : undefined
    if (!radio) return void roveMenu(e, menuItems(menuRef.current!))
    claim(e)
    radio.click()
  }

  const onTrigger = (e: MouseEvent): void => {
    viaKey.current = e.detail === 0
  }

  return { menuRef, onKeyDown, onTrigger }
}
