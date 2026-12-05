// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, type RefObject } from 'react'
import { isCmdOrCtrl, isComposing, keyLetter } from '../keyboard'
import { useModalFocus } from './useModalFocus'

export function useConfirmKeys(ref: RefObject<HTMLElement | null>, modal: boolean | 'inline'): void {
  useModalFocus(ref, modal === true ? 'modal' : modal === 'inline' ? 'inline' : 'off')
  useEffect(() => {
    const root = ref.current!
    const onKey = (e: KeyboardEvent): void => {
      if (isComposing(e)) return
      if (e.key === 'Enter' && (e.target as Element).closest('.btn.danger')) {
        e.preventDefault()
        e.target!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        return
      }
      if (modal === true && isCmdOrCtrl(e) && keyLetter(e) === 'w') e.preventDefault()
    }
    root.addEventListener('keydown', onKey)
    return () => root.removeEventListener('keydown', onKey)
  }, [ref, modal])
}
