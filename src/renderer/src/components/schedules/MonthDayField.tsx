// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { LAST_DAY, monthDayWords } from '@shared/schedule-time'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { useReturnFocus } from './focus'
import { ChevMark } from './marks'
import { stepOption } from './RunsInPicker'
import { menuUnder } from './ScheduleMenu'

const MONTH_DAYS = 28

interface Props {
  mday: number
  onDay: (mday: number) => void
}

interface GridProps extends Props {
  pos: MenuPos
  trigger: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
}

function DayGrid({ mday, onDay, pos, trigger, onClose }: GridProps) {
  const ref = useRef<HTMLDivElement>(null)
  useReturnFocus()
  useEffect(() => ref.current?.querySelector<HTMLElement>('.tp-t.on')?.focus(), [])
  const tile = (day: number, label: string, last = false) => (
    <button
      key={day}
      type="button"
      role="option"
      className={['tp-t', last && 'last', day === mday && 'on'].filter(Boolean).join(' ')}
      aria-label={monthDayWords(day)}
      aria-selected={day === mday}
      onClick={() => onDay(day)}
    >
      {label}
    </button>
  )
  return (
    <RailMenu pos={pos} onClose={onClose} className="sch-menu mpop" menuRef={ref} alsoInside={[trigger]}>
      <div className="mp-g" role="listbox" aria-label="Day of the month" onKeyDown={stepOption}>
        {Array.from({ length: MONTH_DAYS }, (_, i) => tile(i + 1, String(i + 1)))}
        {tile(LAST_DAY, monthDayWords(LAST_DAY), true)}
      </div>
    </RailMenu>
  )
}

export function MonthDayField({ mday, onDay }: Props) {
  const [pos, setPos] = useState<MenuPos | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="pick w-mday"
        aria-label="Day of the month"
        aria-haspopup="listbox"
        aria-expanded={!!pos}
        onClick={(e) => setPos(pos ? null : menuUnder(e.currentTarget))}
      >
        {monthDayWords(mday)}
        <ChevMark />
      </button>
      {pos && (
        <DayGrid
          mday={mday}
          pos={pos}
          trigger={trigger}
          onClose={() => setPos(null)}
          onDay={(d) => {
            onDay(d)
            setPos(null)
          }}
        />
      )}
    </>
  )
}
