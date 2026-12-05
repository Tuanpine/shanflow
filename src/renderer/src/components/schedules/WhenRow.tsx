// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleWhen } from '@shared/protocol'
import { describeWhen } from '@shared/schedule-time'
import { ScheduleClock } from '../icons'
import { DateField } from './DateField'
import { Pick } from './form-controls'
import { HowOftenMenu } from './HowOftenMenu'
import { MonthDayField } from './MonthDayField'
import { TimeField } from './TimeField'
import { Facts } from '../lib/FactDot'
import { intervalLabel, intervalsFor, weekDays, weekStart, type Echo, type WhenFields } from './when-form'

interface FieldProps {
  fields: WhenFields
  onFields: (fields: WhenFields) => void
}

interface RowProps extends FieldProps {
  inSession: boolean
  now: number
}

function Days({ fields, onFields }: FieldProps) {
  const flip = (day: number): void => {
    const on = fields.days.includes(day)
    if (on && fields.days.length === 1) return
    onFields({ ...fields, days: on ? fields.days.filter((d) => d !== day) : [...fields.days, day].sort((a, b) => a - b) })
  }
  return (
    <span className="days" role="group" aria-label="Days">
      {weekDays(weekStart()).map((w) => (
        <button key={w.day} type="button" className={fields.days.includes(w.day) ? 'on' : undefined} aria-pressed={fields.days.includes(w.day)} aria-label={w.long} data-tip={w.long} onClick={() => flip(w.day)}>
          {w.short}
        </button>
      ))}
    </span>
  )
}

function ChoiceField({ fields, onFields, inSession, now }: RowProps) {
  const time = (date: string | null) => <TimeField time={fields.time} date={date} now={now} onTime={(t) => onFields({ ...fields, time: t })} />
  switch (fields.choice) {
    case 'once':
      return (
        <>
          <DateField date={fields.date} now={now} onDate={(date) => onFields({ ...fields, date })} />
          {time(fields.date)}
        </>
      )
    case 'every':
      return (
        <Pick
          label="Interval"
          value={String(fields.minutes)}
          title={inSession ? '5 minutes is the shortest' : 'An hour is the shortest'}
          options={intervalsFor(inSession).map((m) => ({ value: String(m), label: intervalLabel(m) }))}
          onPick={(v) => onFields({ ...fields, minutes: Number(v) })}
        />
      )
    case 'weekly':
    case 'biweekly':
      return (
        <>
          <Days fields={fields} onFields={onFields} />
          {time(null)}
        </>
      )
    case 'monthly':
      return (
        <>
          <MonthDayField mday={fields.mday} onDay={(mday) => onFields({ ...fields, mday })} />
          {time(null)}
        </>
      )
    case 'daily':
    case 'weekdays':
      return time(null)
    default:
      return null
  }
}

export function WhenRow({ fields, onFields, inSession, now, kept, echo }: RowProps & { kept: ScheduleWhen; echo: Echo | null }) {
  return (
    <>
      {fields.choice === 'custom' ? (
        <div className="custom" data-tip="Set by the agent">
          <ScheduleClock className="ck" />
          {describeWhen(kept)}
          <button type="button" className="chg" onClick={() => onFields({ ...fields, choice: null })}>
            Change
          </button>
        </div>
      ) : (
        <span className="sf">
          <HowOftenMenu choice={fields.choice} inSession={inSession} onPick={(choice) => onFields({ ...fields, choice })} />
          <ChoiceField fields={fields} onFields={onFields} inSession={inSession} now={now} />
        </span>
      )}
      {echo && (
        <span className={echo.warn ? 'echo warn' : 'echo'} data-tip={inSession ? 'Ends 7 days after creation' : undefined}>
          <Facts text={echo.text} />
        </span>
      )}
    </>
  )
}
