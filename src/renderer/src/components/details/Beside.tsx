// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { docZoom } from '../../fontScale'
import { useDismiss } from '../lib/overlay/useDismiss'

export function Beside({ anchor, onClose, className, children }: {
  anchor: HTMLElement
  onClose: () => void
  className?: string | undefined
  children: React.ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ top: number; left: number } | null>(null)
  useLayoutEffect(() => {
    const z = docZoom()
    const row = anchor.getBoundingClientRect()
    const list = anchor.closest('.dtl-body')!.getBoundingClientRect()
    const w = ref.current!.offsetWidth * z
    const h = ref.current!.offsetHeight * z
    const top = Math.max(8, Math.min(row.top - 4, window.innerHeight - h - 8))
    const left = list.left - 8 - w >= 8 ? list.left - 8 - w : Math.max(8, Math.min(list.right + 8, window.innerWidth - w - 8))
    setAt({ top: top / z, left: left / z })
  }, [anchor])
  useEffect(() => {
    const onScroll = (e: Event): void => {
      if ((e.target as Node).contains(anchor)) onClose()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [anchor, onClose])
  useDismiss(true, [ref, { current: anchor }], onClose)
  return createPortal(
    <div ref={ref} className={className ? `dtl-beside ${className}` : 'dtl-beside'} style={at ?? { visibility: 'hidden' }}>
      {children}
    </div>,
    document.body
  )
}
