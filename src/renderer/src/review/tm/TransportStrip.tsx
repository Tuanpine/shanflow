// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import { transportKeyAction, type TransportSpeed } from './transport'
import { useDismiss } from '../../components/lib/overlay/useDismiss'
import { isComposing } from '../../components/lib/keyboard'
import { ownKeyTip } from '../../components/lib/keyHint'

const SPEEDS: { v: TransportSpeed; label: string }[] = [
  { v: 0.5, label: '½×' },
  { v: 1, label: '1×' },
  { v: 2, label: '2×' }
]

export function TransportStrip({
  count,
  sel,
  playing,
  speed,
  live,
  onStep,
  onPlayPause,
  onSpeed,
  onLive
}: {
  count: number
  sel: number
  playing: boolean
  speed: TransportSpeed
  live: boolean
  onStep: (delta: -1 | 1) => void
  onPlayPause: () => void
  onSpeed: (speed: TransportSpeed) => void
  onLive: () => void
}) {
  const atFirst = count === 0 || sel <= 0
  const atLast = count === 0 || sel >= count - 1
  const playTitle = playing ? 'Pause (Space)' : 'Play (Space)'
  const onKey = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented || isComposing(e)) return
    const t = e.target as HTMLElement
    const owned = !!t.closest('.tm-speed-wrap') || (e.key === ' ' && !!t.closest('button:not(.tm-play)'))
    const a = transportKeyAction(e.key, owned, e.altKey || e.metaKey || e.ctrlKey || e.shiftKey)
    if (!a) return
    e.preventDefault()
    if (a.type === 'step') onStep(a.delta)
    else onPlayPause()
  }

  return (
    <div
      className={`tm-strip${live ? ' at-head' : ''}`}
      role="group"
      aria-label="Playback"
      tabIndex={-1}
      onKeyDown={onKey}
    >
      <button
        className="tp-btn tm-prev"
        disabled={atFirst}
        data-tip="Step back"
        {...ownKeyTip({ key: 'ArrowLeft' })}
        aria-label="Step back (older)"
        onClick={() => onStep(-1)}
      >
        <svg viewBox="0 0 16 16">
          <path d="M4.5 3.5v9" stroke="currentColor" strokeWidth={1.6} />
          <path d="M12.5 3.5L6.5 8l6 4.5V3.5z" fill="currentColor" />
        </svg>
      </button>
      <button
        className={`tp-btn tm-play${playing ? ' playing' : ''}`}
        data-tip={playing ? 'Pause' : 'Play'}
        {...ownKeyTip({ key: ' ' })}
        aria-label={playTitle}
        onClick={onPlayPause}
      >
        <svg className="play" viewBox="0 0 16 16">
          <path d="M5 3.2v9.6L13.2 8 5 3.2z" fill="currentColor" />
        </svg>
        <svg className="pause" viewBox="0 0 16 16">
          <path d="M5.5 3.5v9M10.5 3.5v9" stroke="currentColor" strokeWidth={2} />
        </svg>
      </button>
      <button
        className="tp-btn tm-next"
        disabled={atLast}
        data-tip="Step forward"
        {...ownKeyTip({ key: 'ArrowRight' })}
        aria-label="Step forward (newer)"
        onClick={() => onStep(1)}
      >
        <svg viewBox="0 0 16 16">
          <path d="M11.5 3.5v9" stroke="currentColor" strokeWidth={1.6} />
          <path d="M3.5 3.5L9.5 8l-6 4.5V3.5z" fill="currentColor" />
        </svg>
      </button>
      <SpeedPicker speed={speed} onSpeed={onSpeed} />
      <button
        className="tp-btn tm-live"
        aria-pressed={live}
        data-tip={live ? 'Live' : 'Go live'}
        aria-label="Go live"
        onClick={onLive}
      >
        <span className="ldot" />
      </button>
    </div>
  )
}

function SpeedPicker({
  speed,
  onSpeed
}: {
  speed: TransportSpeed
  onSpeed: (speed: TransportSpeed) => void
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useDismiss(open, wrapRef, () => setOpen(false))

  return (
    <div className={`tm-speed-wrap${open ? ' open' : ''}`} ref={wrapRef}>
      <button
        className="tp-btn tm-speed-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        data-tip="Playback speed"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="sp-val">{SPEEDS.find((s) => s.v === speed)?.label}</span>
      </button>
      {open && (
        <div className="tm-speed-menu" role="menu">
          {SPEEDS.map((s) => (
            <button
              key={s.v}
              className={`sp-opt${speed === s.v ? ' on' : ''}`}
              role="menuitemradio"
              aria-checked={speed === s.v}
              onClick={() => {
                setOpen(false)
                onSpeed(s.v)
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
