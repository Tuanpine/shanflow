// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../../store'
import { Check, RailOptionsGlyph } from '../icons'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { trace } from '../lib/trace'
import { isComposing, isMacPlatform } from '../lib/keyboard'
import { STEP } from './useRailToolbar'

const log = trace('dock')

interface Props {
  railRef: React.RefObject<HTMLElement | null>
  onClosed: () => void
}

interface Open {
  pos: MenuPos
  beside: boolean
  kbd: boolean
  from?: HTMLElement
}

const isMenuKey = (e: KeyboardEvent): boolean =>
  !isMacPlatform() && (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey))

export function RailFoot({ railRef, onClosed }: Props): React.JSX.Element {
  const [open, setOpen] = useState<Open | null>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  const beside = (el: Element, kbd: boolean, from?: HTMLElement): Open => ({
    pos: { x: railRef.current!.getBoundingClientRect().left - 4, y: el.getBoundingClientRect().bottom },
    beside: true,
    kbd,
    ...(from ? { from } : {})
  })

  useEffect(() => {
    const rail = railRef.current!
    const onMenu = (e: MouseEvent): void => {
      e.preventDefault()
      if ((e as PointerEvent).pointerType === '') return
      setOpen({ pos: { x: e.clientX, y: e.clientY }, beside: false, kbd: false })
    }
    const onKey = (e: KeyboardEvent): void => {
      const tile = (e.target as Element).closest<HTMLElement>('.prail-btn')
      if (!tile || e.defaultPrevented || isComposing(e) || !isMenuKey(e)) return
      e.preventDefault()
      setOpen(beside(tile, true, tile))
    }
    rail.addEventListener('contextmenu', onMenu)
    rail.addEventListener('keydown', onKey)
    return () => {
      rail.removeEventListener('contextmenu', onMenu)
      rail.removeEventListener('keydown', onKey)
    }
  }, [railRef])

  const close = (): void => {
    if (open?.kbd && document.activeElement?.closest('.prail-menu')) (open.from ?? btnRef.current)?.focus()
    setOpen(null)
    onClosed()
  }
  const toggle = (e: React.MouseEvent<HTMLButtonElement>): void => {
    if (open) return close()
    setOpen(beside(e.currentTarget, e.detail === 0))
  }
  return (
    <div className="prail-foot">
      <div className="prail-split" aria-hidden="true" />
      <button
        ref={btnRef}
        className="prail-opts"
        aria-label="Rail options"
        data-tip="Rail options"
        aria-haspopup="menu"
        aria-expanded={!!open}
        onMouseDown={(e) => {
          if (open) e.stopPropagation()
        }}
        onClick={toggle}
      >
        <RailOptionsGlyph />
      </button>
      {open && (
        <RailMenu pos={open.pos} endAt={open.beside} onClose={close} className="prail-menu">
          <RailOptions kbd={open.kbd} onPicked={close} />
        </RailMenu>
      )}
    </div>
  )
}

const ITEM = '[role="menuitemradio"]'

function RailOptions({ kbd, onPicked }: { kbd: boolean; onPicked: () => void }) {
  const folded = useStore((s) => s.railFolded)
  const auto = useStore((s) => s.railAuto)
  const setRailFolded = useStore((s) => s.setRailFolded)
  const setRailAuto = useStore((s) => s.setRailAuto)
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (kbd) ref.current!.querySelector<HTMLElement>(`${ITEM}[aria-checked="true"]`)!.focus()
  }, [kbd])

  const onKey = (e: React.KeyboardEvent): void => {
    const step = STEP[e.key]
    if (!step) return
    e.preventDefault()
    const items = [...ref.current!.querySelectorAll<HTMLElement>(ITEM)]
    items[step(items.indexOf(document.activeElement as HTMLElement), items.length)]!.focus()
  }
  const choice = (label: string, on: boolean, pick: () => void): React.JSX.Element => (
    <button
      role="menuitemradio"
      aria-checked={on}
      onClick={() => {
        log('rail.option', { label })
        pick()
        onPicked()
      }}
    >
      {label}
      {on && <Check className="rm-cur" />}
    </button>
  )
  return (
    <div role="menu" aria-label="Rail options" ref={ref} onKeyDown={onKey}>
      {choice('Show names', !folded, () => setRailFolded(false))}
      {choice('Icons only', folded, () => setRailFolded(true))}
      <div className="rail-div" role="separator" />
      {choice('Always shown', !auto, () => setRailAuto(false))}
      {choice('Show on hover', auto, () => setRailAuto(true))}
    </div>
  )
}
