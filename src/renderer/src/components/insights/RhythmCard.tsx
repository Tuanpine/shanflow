// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { UsageRhythm } from '@shared/protocol'

const CELL = 13
const GAP = 3
const MIN_WEEKS = 12
const MAX_WEEKS = 48
const GUTTER = 26 + 8

function localDayKey(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function level(count: number): number {
  if (count === 0) return 0
  return count <= 5 ? 1 : count <= 14 ? 2 : count <= 26 ? 3 : 4
}

export function peakHour(promptHours: number[]): string {
  const max = Math.max(...promptHours, 0)
  if (max === 0) return '—'
  const h = promptHours.indexOf(max)
  const fmt = (hour: number): string => {
    const twelve = hour % 12 === 0 ? 12 : hour % 12
    return `${twelve} ${hour < 12 ? 'AM' : 'PM'}`
  }
  const from = fmt(h)
  const to = fmt((h + 1) % 24)
  const [fh, fm] = from.split(' ')
  const [th, tm] = to.split(' ')
  return fm === tm ? `${fh}–${th} ${tm}` : `${from}–${to}`
}

interface Grid {
  weeks: number
  monthLabels: string[]
  cols: { count: number; title: string; lvl: number; fut: boolean }[][]
  activeDays: number
  totalDays: number
  median: number
}

export function buildGrid(rhythm: UsageRhythm, weeks: number): Grid {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(today)
  start.setDate(today.getDate() - today.getDay() - (weeks - 1) * 7)

  const monthLabels: string[] = []
  const cols: Grid['cols'] = []
  const counts: number[] = []
  let activeDays = 0
  let totalDays = 0
  let prevMonth = -1

  for (let w = 0; w < weeks; w++) {
    const weekStart = new Date(start)
    weekStart.setDate(start.getDate() + w * 7)
    monthLabels.push(
      weekStart.getMonth() !== prevMonth ? weekStart.toLocaleDateString(undefined, { month: 'short' }) : ''
    )
    prevMonth = weekStart.getMonth()

    const col: Grid['cols'][number] = []
    for (let dow = 0; dow < 7; dow++) {
      const d = new Date(start)
      d.setDate(start.getDate() + w * 7 + dow)
      if (d > today) {
        col.push({ count: 0, title: '', lvl: 0, fut: true })
        continue
      }
      const count = rhythm.promptsByDay[localDayKey(d)] ?? 0
      totalDays++
      if (count > 0) {
        activeDays++
        counts.push(count)
      }
      const ds = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      const title = `${count === 0 ? 'no prompts' : `${count} prompt${count === 1 ? '' : 's'}`} · ${ds}`
      col.push({ count, title, lvl: level(count), fut: false })
    }
    cols.push(col)
  }
  if (monthLabels[0] && monthLabels[1]) monthLabels[0] = ''

  counts.sort((a, b) => a - b)
  const median = counts.length ? (counts[Math.floor(counts.length / 2)] ?? 0) : 0
  return { weeks, monthLabels, cols, activeDays, totalDays, median }
}

function useFittedWeeks(): { wrapRef: React.RefObject<HTMLDivElement | null>; weeks: number } {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const [weeks, setWeeks] = useState(MIN_WEEKS)
  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let timer: ReturnType<typeof setTimeout> | undefined
    const fit = (): void => {
      const avail = el.clientWidth - GUTTER
      setWeeks(Math.max(MIN_WEEKS, Math.min(MAX_WEEKS, Math.floor((avail + GAP) / (CELL + GAP)))))
    }
    const ro = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(fit, 150)
    })
    ro.observe(el)
    fit()
    return () => {
      clearTimeout(timer)
      ro.disconnect()
    }
  }, [])
  return { wrapRef, weeks }
}

export function RhythmCard({ rhythm }: { rhythm: UsageRhythm }): React.JSX.Element {
  const { wrapRef, weeks } = useFittedWeeks()
  const grid = buildGrid(rhythm, weeks)
  const ramp = [0, 22, 46, 70, 100]

  return (
    <div className="card rhythm">
      <div className="card-top">
        <span className="lbl" data-tip="Ignores the window">
          When work happens
        </span>
      </div>
      <div className="rhythm-body">
        <div className="rhythm-reads">
          <div className="rr">
            <span className="rr-k">Active days</span>
            <span className="rr-v">{`${grid.activeDays} of ${grid.totalDays}`}</span>
          </div>
          <div className="rr">
            <span className="rr-k">Peak hour</span>
            <span className="rr-v">{peakHour(rhythm.promptHours)}</span>
          </div>
          <div className="rr">
            <span className="rr-k">Typical day</span>
            <span className="rr-v">{grid.median > 0 ? `${grid.median} prompt${grid.median === 1 ? '' : 's'}` : '—'}</span>
          </div>
        </div>
        <div className="rhythm-grid">
          <div className="actwrap" ref={wrapRef}>
            <div className="actdays" aria-hidden="true">
              <span />
              <span>Mon</span>
              <span />
              <span>Wed</span>
              <span />
              <span>Fri</span>
              <span />
            </div>
            <div className="actgrid">
              <div className="actmonths" aria-hidden="true">
                {grid.monthLabels.map((m, i) => (
                  <span key={i}>{m}</span>
                ))}
              </div>
              <div className="actmap" role="img" aria-label={`Prompts per day over the past ${grid.weeks} weeks`}>
                {grid.cols.map((col, w) => (
                  <div key={w} className="actcol">
                    {col.map((cell, dow) =>
                      cell.fut ? (
                        <div key={dow} className="actcell fut" />
                      ) : (
                        <div key={dow} className={`actcell${cell.lvl ? ` l${cell.lvl}` : ''}`} data-tip={cell.title} />
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="actscale">
            <span>{grid.weeks} weeks ago</span>
            <span className="ramp">
              <span>Less</span>
              {ramp.map((mix) => (
                <i
                  key={mix}
                  style={{
                    background:
                      mix === 0 ? 'var(--card)' : mix === 100 ? 'var(--accent)' : `color-mix(in srgb, var(--accent) ${mix}%, var(--card))`
                  }}
                />
              ))}
              <span>More</span>
            </span>
            <span>This week</span>
          </div>
        </div>
      </div>
    </div>
  )
}
