// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
type Entry = { t: number; ns: string; args: unknown[] }

const RING_MAX = 600
const ring: Entry[] = []

function readFlag(): string | null {
  try {
    return localStorage.getItem('cc:trace')
  } catch {
    return null
  }
}

let flag = readFlag()

function mirrors(ns: string): boolean {
  if (!flag) return false
  if (flag === '1' || flag === '*') return true
  return flag
    .split(',')
    .map((s) => s.trim())
    .includes(ns)
}

function push(ns: string, args: unknown[]): void {
  ring.push({ t: Date.now(), ns, args })
  if (ring.length > RING_MAX) ring.shift()
}

export interface TraceLogger {
  (...args: unknown[]): void
  warn(...args: unknown[]): void
  error(...args: unknown[]): void
}

const asText = (a: unknown): unknown => {
  if (a === null || typeof a !== 'object' || a instanceof Error) return a
  try {
    return JSON.stringify(a)
  } catch {
    return String(a)
  }
}

export function trace(ns: string): TraceLogger {
  const fn = ((...args: unknown[]) => {
    push(ns, args)
    if (mirrors(ns)) console.debug(`[${ns}]`, ...args)
  }) as TraceLogger
  fn.warn = (...args: unknown[]) => {
    push(ns, ['WARN', ...args])
    console.warn(`[${ns}]`, ...args.map(asText))
  }
  fn.error = (...args: unknown[]) => {
    push(ns, ['ERROR', ...args])
    console.error(`[${ns}]`, ...args.map(asText))
  }
  return fn
}

function dump(): Entry[] {
  const base = ring.length ? ring[0]!.t : 0
  for (const e of ring) console.log(`+${e.t - base}ms [${e.ns}]`, ...e.args)
  return ring.slice()
}

if (typeof window !== 'undefined') {
  const api = Object.assign(dump, {
    ring: (): Entry[] => ring.slice(),
    clear: (): void => {
      ring.length = 0
    },
    enable: (nsList = '*'): void => {
      try {
        localStorage.setItem('cc:trace', nsList)
      } catch {
      }
      flag = readFlag()
    },
    disable: (): void => {
      try {
        localStorage.removeItem('cc:trace')
      } catch {
      }
      flag = readFlag()
    }
  })
  ;(window as unknown as { __ccTrace: typeof api }).__ccTrace = api
  window.addEventListener('storage', (e) => {
    if (e.key === 'cc:trace' || e.key === null) flag = readFlag()
  })
}
