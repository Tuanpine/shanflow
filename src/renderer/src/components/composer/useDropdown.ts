// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { docZoom } from '../../fontScale'

interface DropdownPos {
  top: number
  bottom: number
  left: number
  openDown: boolean
}

const GAP = 10

export function useDropdown(open: boolean, dropdownWidth: number, anchor?: RefObject<HTMLButtonElement | null>) {
  const ownRef = useRef<HTMLButtonElement>(null)
  const triggerRef = anchor ?? ownRef
  const [pos, setPos] = useState<DropdownPos | null>(null)

  const measure = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const z = docZoom()
    const r0 = el.getBoundingClientRect()
    const r = { top: r0.top / z, bottom: r0.bottom / z, left: r0.left / z, right: r0.right / z }
    const vh = window.innerHeight / z
    const vw = window.innerWidth / z
    const spaceAbove = r.top
    const spaceBelow = vh - r.bottom
    const openDown = spaceAbove < 380 && spaceBelow > spaceAbove
    const maxLeft = vw - dropdownWidth - 8
    setPos({
      top: openDown ? r.bottom + GAP : 0,
      bottom: openDown ? 0 : vh - r.top + GAP,
      left: Math.max(8, r.left > maxLeft ? Math.min(r.right - dropdownWidth, maxLeft) : r.left),
      openDown
    })
  }, [dropdownWidth])

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    measure()
  }, [open, measure])

  const style = pos
    ? ({
        position: 'fixed' as const,
        left: pos.left,
        ...(pos.openDown ? { top: pos.top } : { bottom: pos.bottom }),
        width: dropdownWidth,
        zIndex: 2000
      } as React.CSSProperties)
    : undefined

  return { triggerRef, style }
}
