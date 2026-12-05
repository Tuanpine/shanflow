// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState, type KeyboardEvent } from 'react'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { menuUnder } from './ScheduleMenu'
import { isComposing } from '../lib/keyboard'
import { clockOf, hourTiles, minuteTiles, parseTime, stepTime, timeLabel, uses24Hour, type Tile } from './when-form'

interface Props {
  time: string
  date: string | null
  now: number
  onTime: (time: string) => void
}

interface TilesProps {
  tiles: Tile[]
  on: number
  onPick: (value: number) => void
  name?: (value: number) => string
}

function Tiles({ tiles, on, onPick, name }: TilesProps) {
  return (
    <>
      {tiles.map((t) => (
        <button
          key={t.value}
          type="button"
          className={t.value === on ? 'tp-t on' : 'tp-t'}
          aria-label={name?.(t.value)}
          aria-pressed={t.value === on}
          disabled={t.past}
          onClick={() => onPick(t.value)}
        >
          {t.label}
        </button>
      ))}
    </>
  )
}

interface GridProps extends Props {
  pos: MenuPos
  field: React.RefObject<HTMLInputElement | null>
  onClose: () => void
}

function TimeGrid({ time, date, now, onTime, pos, field, onClose }: GridProps) {
  const [hour = 9, minute = 0] = time.split(':').map(Number)
  const h12 = !uses24Hour()
  return (
    <RailMenu pos={pos} onClose={onClose} className="sch-menu tpop" alsoInside={[field]}>
      <div role="dialog" aria-label="Pick a time" onMouseDown={(e) => e.preventDefault()}>
        <div className={h12 ? 'tp-h ap' : 'tp-h'} role="group" aria-label="Hour">
          {h12 && <span className="tp-ap am">AM</span>}
          {h12 && <span className="tp-ap pm">PM</span>}
          <Tiles tiles={hourTiles(date, now)} on={hour} name={(h) => timeLabel(clockOf(h, 0))} onPick={(h) => onTime(clockOf(h, minute))} />
        </div>
        <div className="tp-sep" />
        <div className={h12 ? 'tp-m ap' : 'tp-m'} role="group" aria-label="Minute">
          {h12 && <span />}
          <Tiles
            tiles={minuteTiles(date, time, now)}
            on={minute}
            onPick={(m) => {
              onTime(clockOf(hour, m))
              onClose()
            }}
          />
        </div>
      </div>
    </RailMenu>
  )
}

export function TimeField({ time, date, now, onTime }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const [grid, setGrid] = useState<MenuPos | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const before = useRef(time)
  const open = (el: HTMLElement): void => setGrid((g) => g ?? menuUnder(el))
  const settle = (): void => {
    if (draft !== null && !parseTime(draft)) onTime(before.current)
    setDraft(null)
    setGrid(null)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (isComposing(e)) return
    if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
      e.preventDefault()
      settle()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setDraft(null)
      onTime(stepTime(time, e.key === 'ArrowUp' ? 1 : -1))
    }
  }
  return (
    <>
      <input
        ref={field}
        className="fld w-time"
        role="combobox"
        aria-label="Time"
        aria-haspopup="dialog"
        aria-expanded={!!grid}
        spellCheck={false}
        value={draft ?? timeLabel(time)}
        onFocus={(e) => {
          e.currentTarget.select()
          open(e.currentTarget)
        }}
        onClick={(e) => open(e.currentTarget)}
        onBlur={settle}
        onKeyDown={onKey}
        onChange={(e) => {
          if (draft === null) before.current = time
          setDraft(e.target.value)
          const typed = parseTime(e.target.value)
          if (typed) onTime(typed)
        }}
      />
      {grid && (
        <TimeGrid
          time={time}
          date={date}
          now={now}
          pos={grid}
          field={field}
          onClose={() => setGrid(null)}
          onTime={(t) => {
            setDraft(null)
            onTime(t)
          }}
        />
      )}
    </>
  )
}
