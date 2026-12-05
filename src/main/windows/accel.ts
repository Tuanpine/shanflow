// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface KeyPress {
  type?: string
  key: string
  code: string
  control: boolean
  meta: boolean
  shift: boolean
  alt: boolean
}

export function accelHeld(input: KeyPress, platform: NodeJS.Platform = process.platform): boolean {
  return platform === 'darwin' ? input.meta && !input.control : input.control && !input.meta
}

export function letterOf(input: KeyPress): string {
  const k = input.key.toLowerCase()
  if (/^[a-z]$/.test(k)) return k
  const m = /^Key([A-Z])$/.exec(input.code)
  return m ? m[1]!.toLowerCase() : k
}

export function isQuitChord(input: KeyPress, platform: NodeJS.Platform = process.platform): boolean {
  return (
    platform !== 'darwin' &&
    input.type === 'keyDown' &&
    accelHeld(input, platform) &&
    !input.shift &&
    !input.alt &&
    letterOf(input) === 'q'
  )
}
