// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useDismiss } from './overlay/useDismiss'
import { closeToButton, focusChecked, menuButtonKeys, useKeyOpened } from './menu-nav'

const HOVER_OPEN_MS = 120
const HOVER_CLOSE_MS = 200

export interface VmRung {
  id: string
  label: string
  icon?: React.JSX.Element
  checked?: boolean
  sep?: boolean
  disabled?: { note?: string; tip: string }
}

function VmFace({
  icon,
  tag,
  label,
  chevron
}: {
  icon: React.ReactNode
  tag: string | undefined
  label: string
  chevron: boolean
}): React.JSX.Element {
  return (
    <>
      {icon && <span className="vm-cur-ico">{icon}</span>}
      {tag && <span className="vm-tag">{tag}</span>}
      {label !== '' && <span className="vm-cur">{label}</span>}
      {chevron && (
        <svg className="vm-cv" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2 4l3 3 3-3" />
        </svg>
      )}
    </>
  )
}

export function VmMenu({
  current,
  rungs,
  onPick,
  title,
  label,
  className,
  multi = false,
  buttonLabel,
  tag,
  buttonIcon,
  ariaLabel,
  chevron,
  focusOnOpen = false,
  hoverOpen = false
}: {
  current?: string
  rungs: VmRung[]
  onPick: (id: string) => void
  title?: string
  label?: string
  className?: string
  multi?: boolean
  buttonLabel?: string
  tag?: string
  buttonIcon?: React.JSX.Element
  ariaLabel?: string
  chevron?: boolean
  focusOnOpen?: boolean
  hoverOpen?: boolean
}): React.JSX.Element {
  const [open, setOpen] = useState<boolean | 'hover'>(false)
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const ref = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const markKey = useKeyOpened(!!open, menuRef)
  const close = (): void => closeToButton(menuRef.current, btnRef.current, () => setOpen(false))

  const pick = (id: string): void => {
    onPick(id)
    if (!multi) close()
  }
  useDismiss(!!open, ref, close)
  useEffect(() => {
    if (open === true && focusOnOpen && menuRef.current) focusChecked(menuRef.current)
  }, [open, focusOnOpen])
  useEffect(() => () => clearTimeout(hoverTimer.current), [])
  const hover = (enter: boolean): void => {
    clearTimeout(hoverTimer.current)
    if (enter && !open) hoverTimer.current = setTimeout(() => setOpen('hover'), HOVER_OPEN_MS)
    if (!enter && open === 'hover') hoverTimer.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS)
  }

  const cur = rungs.find((r) => r.id === current) ?? rungs[0]!
  const btnLabel = buttonLabel ?? cur.label

  return (
    <div
      className={`vm${open ? ' open' : ''}${className ? ' ' + className : ''}`}
      ref={ref}
      {...(hoverOpen ? { onPointerEnter: () => hover(true), onPointerLeave: () => hover(false) } : {})}
    >
      <button
        ref={btnRef}
        className="vm-btn"
        aria-haspopup="menu"
        aria-expanded={!!open}
        data-tip={hoverOpen ? '' : (title ?? 'View mode')}
        {...(ariaLabel ? { 'aria-label': ariaLabel } : {})}
        onClick={(e) => {
          markKey(e)
          clearTimeout(hoverTimer.current)
          setOpen((o) => o !== true)
        }}
      >
        <VmFace icon={buttonIcon ?? cur.icon} tag={tag} label={btnLabel} chevron={chevron ?? btnLabel !== ''} />
      </button>
      {open && (
        <div
          ref={menuRef}
          className="vm-menu"
          role="menu"
          aria-label={label ?? 'View mode'}
          onKeyDown={(e) => menuButtonKeys(e, menuRef.current!, close)}
        >
          {rungs.map((r) => [
            r.sep && <div key={`${r.id}-sep`} className="vm-sep" role="separator" />,
            <button
              key={r.id}
              role={multi ? 'menuitemcheckbox' : 'menuitemradio'}
              aria-checked={!!r.checked}
              {...(r.disabled ? { 'aria-disabled': true, 'data-tip': r.disabled.tip } : {})}
              onClick={() => !r.disabled && pick(r.id)}
            >
              {r.icon}
              <span className="vm-mlabel">{r.label}</span>
              {r.disabled?.note && <span className="vm-note">{r.disabled.note}</span>}
            </button>
          ])}
        </div>
      )}
    </div>
  )
}
