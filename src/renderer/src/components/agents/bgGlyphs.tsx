// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef } from 'react'
import type { TaskKind } from '../../tasks/task-kind'

const EQ_PERIOD_MS = 1100

function joinBeat(el: HTMLElement, startedAt: number): void {
  el.style.setProperty('--eq-at', `${-(startedAt % EQ_PERIOD_MS)}ms`)
}

export function EqBars() {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    joinBeat(el, performance.now())
    const onStart = (e: Event): void => {
      const start = (e.target as Element).getAnimations()[0]?.startTime
      joinBeat(el, typeof start === 'number' ? start : performance.now())
    }
    el.addEventListener('animationstart', onStart)
    return () => el.removeEventListener('animationstart', onStart)
  }, [])
  return (
    <span ref={ref} className="eq" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}

export function PersonGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="8" cy="5" r="2.5" />
      <path d="M3 13.5c.7-2.5 2.6-4 5-4s4.3 1.5 5 4" />
    </svg>
  )
}

export function CommandGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
      <path d="M9.6 5 6.4 11" />
    </svg>
  )
}

function WorkflowGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <circle cx="4" cy="8" r="1.6" />
      <circle cx="12" cy="4.3" r="1.6" />
      <circle cx="12" cy="11.7" r="1.6" />
      <path d="M5.6 8 10.4 4.9M5.6 8 10.4 11.1" />
    </svg>
  )
}

function MonitorGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M1.5 8S4 3.8 8 3.8 14.5 8 14.5 8 12 12.2 8 12.2 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </svg>
  )
}

export function SpeciesMark({ kind }: { kind: TaskKind }) {
  switch (kind) {
    case 'command':
      return <span className="sig">$</span>
    case 'monitor':
      return <MonitorGlyph />
    case 'workflow':
      return <WorkflowGlyph />
    case 'subagent':
    case 'remote':
      return <PersonGlyph />
  }
}

export function GroupChev() {
  return (
    <svg className="grp-chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5}>
      <path d="M3 1.5L7 5l-4 3.5" />
    </svg>
  )
}

export function DoneTick() {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path d="M2 6.5L4.8 9 10 3.5" />
    </svg>
  )
}

export function FilterIcon({ filter }: { filter: 'all' | 'agent' | 'command' | 'monitor' | 'workflow' }) {
  switch (filter) {
    case 'all':
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" />
        </svg>
      )
    case 'agent':
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <circle cx="8" cy="5" r="2.3" />
          <path d="M3.5 13c.7-2.3 2.4-3.6 4.5-3.6s3.8 1.3 4.5 3.6" />
        </svg>
      )
    case 'command':
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M3.5 4.5l3.5 3.5-3.5 3.5M8.5 11.5h4" />
        </svg>
      )
    case 'monitor':
      return (
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}>
          <path d="M1.5 8h3l2-4 2.5 8 2-6 1.5 2h2" />
        </svg>
      )
    case 'workflow':
      return <WorkflowGlyph />
  }
}
