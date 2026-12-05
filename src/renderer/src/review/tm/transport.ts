// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type TransportSpeed = 0.5 | 1 | 2

export interface TransportState {
  sel: number
  live: boolean
  playing: boolean
  speed: TransportSpeed
}

export type TransportAction =
  | { type: 'select'; index: number; user: boolean }
  | { type: 'step'; delta: -1 | 1 }
  | { type: 'playPause' }
  | { type: 'tick' }
  | { type: 'setSpeed'; speed: TransportSpeed }
  | { type: 'goLive' }
  | { type: 'countChanged' }

export const BASE_TICK_MS = 800

export function initialTransport(count: number): TransportState {
  return { sel: Math.max(0, count - 1), live: true, playing: false, speed: 1 }
}

export function transportReducer(
  s: TransportState,
  a: TransportAction,
  count: number
): TransportState {
  const clamp = (i: number): number => Math.min(Math.max(0, count - 1), Math.max(0, i))
  switch (a.type) {
    case 'select':
      return a.user
        ? { ...s, sel: clamp(a.index), live: false, playing: false }
        : { ...s, sel: clamp(a.index) }
    case 'step':
      return { ...s, sel: clamp(s.sel + a.delta), live: false, playing: false }
    case 'playPause':
      if (s.playing) return { ...s, playing: false }
      return { ...s, playing: true, live: false, sel: s.sel >= count - 1 ? 0 : s.sel }
    case 'tick':
      if (s.sel >= count - 1) return { ...s, playing: false }
      return { ...s, sel: s.sel + 1 }
    case 'setSpeed':
      return { ...s, speed: a.speed }
    case 'goLive':
      return { ...s, live: true, playing: false, sel: clamp(count - 1) }
    case 'countChanged':
      return { ...s, sel: s.live ? clamp(count - 1) : clamp(s.sel) }
  }
}

export function transportKeyAction(key: string, owned: boolean, modified = false): TransportAction | null {
  if (owned || modified) return null
  if (key === 'ArrowLeft') return { type: 'step', delta: -1 }
  if (key === 'ArrowRight') return { type: 'step', delta: 1 }
  if (key === ' ') return { type: 'playPause' }
  return null
}
