// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { useReturnFocus } from './focus'
import { ChevMark } from './marks'
import { menuUnder } from './ScheduleMenu'
import { dateLabel, monthGrid, weekDays, weekStart } from './when-form'

interface Props {
  date: string
  now: number
  onDate: (date: string) => void
}

const monthIndex = (d: Date): number => d.getFullYear() * 12 + d.getMonth()

function NavMark({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

interface CalendarProps extends Props {
  pos: MenuPos
  trigger: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
}

function Calendar({ date, now, onDate, pos, trigger, onClose }: CalendarProps) {
  const [month, setMonth] = useState(() => monthIndex(new Date(`${date}T00:00`)))
  const ref = useRef<HTMLDivElement>(null)
  useReturnFocus()
  useEffect(() => {
    const menu = ref.current
    ;(menu?.querySelector<HTMLElement>('.tp-t.on:not(:disabled)') ?? menu?.querySelector<HTMLElement>('.tp-t:not(:disabled)'))?.focus()
  }, [])
  const start = weekStart()
  const year = Math.floor(month / 12)
  const title = new Date(year, month % 12, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return (
    <RailMenu pos={pos} onClose={onClose} className="sch-menu dpop" menuRef={ref} alsoInside={[trigger]}>
      <div role="dialog" aria-label="Pick a date">
        <div className="dp-head">
          <b>{title}</b>
          <button type="button" className="dp-nav" aria-label="Previous month" data-tip="Previous month" disabled={month <= monthIndex(new Date(now))} onClick={() => setMonth(month - 1)}>
            <NavMark d="M6.5 2 3.5 5l3 3" />
          </button>
          <button type="button" className="dp-nav" aria-label="Next month" data-tip="Next month" onClick={() => setMonth(month + 1)}>
            <NavMark d="M3.5 2l3 3-3 3" />
          </button>
        </div>
        <div className="dp-g">
          {weekDays(start).map((w) => (
            <span key={w.day} className="wd" data-tip={w.long}>
              {w.short}
            </span>
          ))}
          {monthGrid(year, month % 12, now, start)
            .flat()
            .map((d) =>
              d.inMonth ? (
                <button
                  key={d.date}
                  type="button"
                  className={['tp-t', d.today && 'today', d.date === date && 'on'].filter(Boolean).join(' ')}
                  aria-label={dateLabel(d.date, now)}
                  aria-pressed={d.date === date}
                  disabled={d.past}
                  onClick={() => onDate(d.date)}
                >
                  {d.day}
                </button>
              ) : (
                <span key={d.date} />
              )
            )}
        </div>
      </div>
    </RailMenu>
  )
}

export function DateField({ date, now, onDate }: Props) {
  const [pos, setPos] = useState<MenuPos | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="pick w-date"
        aria-label="Date"
        aria-haspopup="dialog"
        aria-expanded={!!pos}
        onClick={(e) => setPos(pos ? null : menuUnder(e.currentTarget))}
      >
        {dateLabel(date, now)}
        <ChevMark />
      </button>
      {pos && (
        <Calendar
          date={date}
          now={now}
          pos={pos}
          trigger={trigger}
          onClose={() => setPos(null)}
          onDate={(d) => {
            onDate(d)
            setPos(null)
          }}
        />
      )}
    </>
  )
}
