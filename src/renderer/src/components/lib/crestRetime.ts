// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const WMIN = 40
const WMAX = 400

export function crestPass(width: number, tminS: number, tmaxS: number): number {
  const k = Math.min(1, Math.max(0, (width - WMIN) / (WMAX - WMIN)))
  return tminS + (tmaxS - tminS) * k
}

export const crestRate = (width: number, tminS: number, tmaxS: number, everyS: number): number =>
  everyS / crestPass(width, tminS, tmaxS)

const readSeconds = (styles: CSSStyleDeclaration, prop: string, fallback: number): number => {
  const v = parseFloat(styles.getPropertyValue(prop))
  return Number.isFinite(v) && v > 0 ? v : fallback
}

interface CrestAnimation extends Animation {
  readonly animationName?: string
}

function msUntilRest(el: HTMLElement, rOld: number, rNew: number): number {
  const a = el.getAnimations?.().find((x) => (x as CrestAnimation).animationName === 'live-crest')
  const t = a?.currentTime
  const d = a?.effect?.getTiming().duration
  if (typeof t !== 'number' || typeof d !== 'number' || d <= 0) return 0
  return Math.max(0, (1 / Math.min(rOld, rNew) - (t % d) / d) * d)
}

type Later = (el: HTMLElement, ms: number) => void

function retime(crests: Iterable<HTMLElement>, later: Later): void {
  const root = getComputedStyle(document.documentElement)
  const tmin = readSeconds(root, '--live-tmin', 0.7)
  const tmax = readSeconds(root, '--live-tmax', 1.2)
  const every = readSeconds(root, '--live-every', 4)
  const sized = [...crests].map((el) => [el, el.getBoundingClientRect().width] as const)
  for (const [el, w] of sized) {
    if (w <= 0) continue
    const r = crestRate(w, tmin, tmax, every).toFixed(3)
    const was = el.style.getPropertyValue('--live-r')
    if (was === r) continue
    const left = was ? msUntilRest(el, Number(was), Number(r)) : 0
    if (left > 0) later(el, left)
    else el.style.setProperty('--live-r', r)
  }
}

const holdsCrest = (n: Node): boolean =>
  n instanceof Element && (n.classList.contains('crest') || n.querySelector('.crest') !== null)

function changesCrests(r: MutationRecord): boolean {
  if (r.type === 'attributes')
    return (r.target as Element).classList.contains('crest') || !!r.oldValue?.split(/\s+/).includes('crest')
  if (r.type !== 'childList') return false
  return [...r.addedNodes].some(holdsCrest) || [...r.removedNodes].some(holdsCrest)
}

const crestOf = (node: Node): HTMLElement | null =>
  (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>('.crest') ?? null

let started = false

export function startCrestRetimer(): void {
  if (started) return
  started = true
  const watched = new Set<HTMLElement>()
  const dirty = new Set<HTMLElement>()
  let scan = true
  let queued = false
  const waiting = new WeakSet<HTMLElement>()
  const later: Later = (el, ms) => {
    if (waiting.has(el)) return
    waiting.add(el)
    setTimeout(() => {
      waiting.delete(el)
      dirty.add(el)
      schedule()
    }, ms)
  }
  const sizes = new ResizeObserver((entries) => retime(entries.map((e) => e.target as HTMLElement), later))
  const find = (): void => {
    const now = new Set(document.querySelectorAll<HTMLElement>('.crest'))
    for (const el of watched) {
      if (now.has(el)) continue
      watched.delete(el)
      dirty.delete(el)
      sizes.unobserve(el)
    }
    for (const el of now) {
      if (watched.has(el)) continue
      watched.add(el)
      sizes.observe(el)
    }
  }
  const flush = (): void => {
    queued = false
    if (scan) find()
    scan = false
    if (dirty.size > 0) retime(dirty, later)
    dirty.clear()
  }
  const schedule = (): void => {
    if (queued) return
    queued = true
    requestAnimationFrame(flush)
  }
  new MutationObserver((records) => {
    for (const r of records) {
      if (changesCrests(r)) scan = true
      const crest = crestOf(r.target)
      if (crest) dirty.add(crest)
    }
    if (scan || dirty.size > 0) schedule()
  }).observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['class']
  })
  const retimeAll = (): void => {
    for (const el of watched) dirty.add(el)
    schedule()
  }
  window.addEventListener('resize', retimeAll)
  void document.fonts?.ready.then(retimeAll)
  schedule()
}
