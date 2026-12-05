// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { isMacPlatform } from '../components/lib/keyboard'

export type HoldKey = 'Meta' | 'Control' | 'Alt'

export const HOLD_MS = 500
export const ACCEL_HOLD_MS = 1000

interface HoldOptions {
  keepOnScroll?: boolean
  ms?: number
  still?: boolean
}

export function accelHoldKey(): HoldKey {
  return isMacPlatform() ? 'Meta' : 'Control'
}

const MODS = ['metaKey', 'ctrlKey', 'altKey', 'shiftKey'] as const
const FLAG: Record<HoldKey, (typeof MODS)[number]> = { Meta: 'metaKey', Control: 'ctrlKey', Alt: 'altKey' }

export function watchStillHold(
  key: HoldKey,
  onChange: (held: boolean) => void,
  { keepOnScroll = false, ms = HOLD_MS, still = false }: HoldOptions = {}
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let held = false
  const end = (): void => {
    clearTimeout(timer)
    timer = undefined
    if (!held) return
    held = false
    onChange(false)
  }
  const alone = (e: KeyboardEvent): boolean => MODS.every((m) => e[m] === (m === FLAG[key]))
  const down = (e: KeyboardEvent): void => {
    if (e.key === key && (e.repeat || timer || held)) return
    if (e.key !== key || !alone(e)) {
      if (!held || still) end()
      return
    }
    timer = setTimeout(() => {
      timer = undefined
      held = true
      onChange(true)
    }, ms)
  }
  const moved = (): void => {
    if (timer) end()
  }
  const up = (e: KeyboardEvent): void => {
    if (e.key === key) end()
  }
  window.addEventListener('keydown', down, true)
  window.addEventListener('keyup', up, true)
  window.addEventListener('blur', end)
  window.addEventListener('pointerdown', end, true)
  if (!keepOnScroll) window.addEventListener('wheel', end, { capture: true, passive: true })
  if (still) window.addEventListener('pointermove', moved, true)
  return () => {
    window.removeEventListener('pointermove', moved, true)
    window.removeEventListener('keydown', down, true)
    window.removeEventListener('keyup', up, true)
    window.removeEventListener('blur', end)
    window.removeEventListener('pointerdown', end, true)
    window.removeEventListener('wheel', end, true)
    end()
  }
}

export function useStillHold(key: HoldKey | null, opts?: HoldOptions): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!key) return
    const stop = watchStillHold(key, setHeld, opts)
    return () => {
      stop()
      setHeld(false)
    }
  }, [key, opts])
  return held
}
