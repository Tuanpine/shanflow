// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface HastNode {
  type: string
  tagName?: string
  properties?: Record<string, unknown>
  value?: string
  children?: HastNode[]
  position?: { start?: { offset?: number } }
}

const ATOMIC_TAGS = new Set(['pre', 'code', 'hr'])

const isAtomic = (n: HastNode): boolean => n.type === 'element' && ATOMIC_TAGS.has(n.tagName ?? '')

export const SPAWN_MS = 180
export const SWEEP_STEP_MS = 30
export const SWEEP_LAG_CAP_MS = 450
export const SETTLE_LINGER_MS = SPAWN_MS + SWEEP_LAG_CAP_MS + 120
const MIN_BURST_SPAWN_MS = 60
const FEATHER_WORDS = SPAWN_MS / SWEEP_STEP_MS

export type SpawnLedger = Set<number>

export interface SpawnState {
  seen: SpawnLedger
  hotUntil: Map<number, number>
  floor: number
  delays: Map<number, number>
  startAt: Map<number, number>
  durs: Map<number, number>
  nextAt: number
  lastEnd: number
  now: number
  step: number
  dur: number
  maxOff: number
}

export const newSpawnState = (floor = 0): SpawnState => ({
  seen: new Set(),
  hotUntil: new Map(),
  floor,
  delays: new Map(),
  startAt: new Map(),
  durs: new Map(),
  nextAt: 0,
  lastEnd: 0,
  now: 0,
  step: SWEEP_STEP_MS,
  dur: SPAWN_MS,
  maxOff: -1
})

function pace(state: SpawnState, fresh: number): void {
  state.nextAt = Math.min(Math.max(state.now, state.nextAt), state.now + SWEEP_LAG_CAP_MS)
  const room = state.now + SWEEP_LAG_CAP_MS - state.nextAt
  state.step = fresh > 1 ? Math.max(1, Math.min(SWEEP_STEP_MS, room / fresh)) : SWEEP_STEP_MS
  state.dur = Math.max(MIN_BURST_SPAWN_MS, Math.min(SPAWN_MS, Math.round(state.step * FEATHER_WORDS)))
}

function claimDelay(state: SpawnState): number {
  const at = Math.max(state.now, state.nextAt)
  state.nextAt = at + state.step
  return Math.round(at - state.now)
}

function priorTiming(state: SpawnState, off: number): { startAt: number; dur: number } {
  let best = -1
  for (const k of state.startAt.keys()) if (k < off && k > best) best = k
  if (best >= 0) return { startAt: state.startAt.get(best)!, dur: state.durs.get(best) ?? SPAWN_MS }
  return { startAt: state.now - SPAWN_MS, dur: SPAWN_MS }
}

function delayFor(state: SpawnState, off: number): number {
  const known = state.delays.get(off)
  if (known != null) return known
  if (off < state.maxOff) {
    const prior = priorTiming(state, off)
    const delay = Math.max(0, Math.round(prior.startAt - state.now))
    state.delays.set(off, delay)
    state.startAt.set(off, prior.startAt)
    state.durs.set(off, prior.dur)
    return delay
  }
  state.maxOff = off
  const delay = claimDelay(state)
  const startAt = state.now + delay
  const dur = Math.min(SPAWN_MS, Math.max(state.dur, Math.round(state.lastEnd - startAt)))
  state.lastEnd = Math.max(state.lastEnd, startAt + dur)
  state.delays.set(off, delay)
  state.startAt.set(off, startAt)
  state.durs.set(off, dur)
  return delay
}

export const COLD_AFTER_MS = SPAWN_MS + SWEEP_STEP_MS

function isCold(state: SpawnState, off: number): boolean {
  const at = state.startAt.get(off)
  if (at == null) return false
  const dur = state.durs.get(off) ?? SPAWN_MS
  return state.now >= at + dur + SWEEP_STEP_MS
}

function animStyle(delay: number, dur: number): string | undefined {
  const parts = [dur !== SPAWN_MS ? `animation-duration:${dur}ms` : '', delay > 0 ? `animation-delay:${delay}ms` : ''].filter(Boolean)
  return parts.length ? parts.join(';') : undefined
}

function stampTiming(props: Record<string, unknown>, off: number, delay: number, state: SpawnState): void {
  const dur = state.durs.get(off) ?? SPAWN_MS
  const style = animStyle(delay, dur)
  if (style) props.style = style
  props['data-sa'] = Math.round(state.startAt.get(off) ?? state.now + delay)
  if (dur !== SPAWN_MS) props['data-dur'] = dur
}

function tokSpan(word: string, off: number, state: SpawnState): HastNode {
  const delay = delayFor(state, off)
  const cold = isCold(state, off)
  const properties: Record<string, unknown> = { className: cold ? ['tok', 'cold'] : ['tok'] }
  if (!cold) stampTiming(properties, off, delay, state)
  return { type: 'element', tagName: 'span', properties, children: [{ type: 'text', value: word.replace(/\s+$/, ' ') }] }
}

export const splitWords = (text: string): string[] => text.match(/\S+\s*|\s+/g) ?? []

function tokenize(value: string, start: number, state: SpawnState): HastNode[] {
  const out: HastNode[] = []
  let plain = ''
  let idx = 0
  const flush = (): void => {
    if (!plain) return
    out.push({ type: 'text', value: plain })
    plain = ''
  }
  for (const word of splitWords(value)) {
    const off = start + idx
    if (off < state.floor || !word.trim()) {
      plain += word
    } else {
      flush()
      out.push(tokSpan(word, off, state))
      state.seen.add(off)
    }
    idx += word.length
  }
  flush()
  return out
}

function atomicWrap(el: HastNode, state: SpawnState): void {
  const start = el.position?.start?.offset
  if (start == null || start < state.floor) return
  const props = (el.properties ??= {})
  const cls = props.className
  const classes = Array.isArray(cls) ? [...cls] : cls ? [String(cls)] : []
  if (!classes.includes('tok-atomic')) classes.push('tok-atomic')
  const delay = delayFor(state, start)
  if (isCold(state, start)) {
    if (!classes.includes('cold')) classes.push('cold')
  } else {
    stampTiming(props, start, delay, state)
  }
  props.className = classes
  state.seen.add(start)
}

const isFresh = (state: SpawnState, off: number | undefined): boolean =>
  off != null && off >= state.floor && off > state.maxOff && !state.seen.has(off)

function countNewInText(child: HastNode, state: SpawnState): number {
  const value = child.value ?? ''
  if (!value.trim()) return 0
  const start = child.position?.start?.offset
  if (start == null) return 0
  let n = 0
  let idx = 0
  for (const word of splitWords(value)) {
    if (word.trim() && isFresh(state, start + idx)) n++
    idx += word.length
  }
  return n
}

function countNewIn(child: HastNode, state: SpawnState): number {
  if (child.type === 'text') return countNewInText(child, state)
  if (isAtomic(child)) return isFresh(state, child.position?.start?.offset) ? 1 : 0
  return child.type === 'element' ? countNewWords(child, state) : 0
}

function countNewWords(node: HastNode, state: SpawnState): number {
  let n = 0
  for (const child of node.children ?? []) n += countNewIn(child, state)
  return n
}

export function wrapProseWords(node: HastNode, state: SpawnState = newSpawnState()): void {
  pace(state, countNewWords(node, state))
  walkWrap(node, state)
}

function firstOffsetIn(node: HastNode): number | undefined {
  if (node.type === 'text') {
    const start = node.position?.start?.offset
    const m = start == null ? null : /\S/.exec(node.value ?? '')
    return m ? start! + m.index : undefined
  }
  if (isAtomic(node)) return node.position?.start?.offset
  for (const child of node.children ?? []) {
    const off = firstOffsetIn(child)
    if (off != null) return off
  }
  return undefined
}

function wrapListItem(el: HastNode, state: SpawnState): void {
  const off = firstOffsetIn(el)
  walkWrap(el, state)
  if (off == null || off < state.floor || isCold(state, off)) return
  const startAt = state.startAt.get(off)
  if (startAt == null) return
  const delay = state.delays.get(off) ?? 0
  const dur = state.durs.get(off) ?? SPAWN_MS
  const props = (el.properties ??= {})
  props['data-sa'] = Math.round(startAt)
  if (dur !== SPAWN_MS) props['data-dur'] = dur
  const parts = [dur !== SPAWN_MS ? `--li-dur:${dur}ms` : '', delay > 0 ? `--li-delay:${delay}ms` : ''].filter(Boolean)
  if (parts.length) props.style = parts.join(';')
}

function wrapBlock(el: HastNode, state: SpawnState): void {
  if (isAtomic(el)) atomicWrap(el, state)
  else if (el.type === 'element' && el.tagName === 'li') wrapListItem(el, state)
  else if (el.type === 'element') walkWrap(el, state)
}

function wrapText(children: HastNode[], i: number, state: SpawnState): number {
  const value = children[i]!.value ?? ''
  const start = children[i]!.position?.start?.offset
  if (!value.trim() || start == null || start + value.length <= state.floor) return i
  const repl = tokenize(value, start, state)
  children.splice(i, 1, ...repl)
  return i + repl.length - 1
}

function walkWrap(node: HastNode, state: SpawnState): void {
  const children = node.children ?? []
  for (let i = 0; i < children.length; i++) {
    if (children[i]!.type === 'text') i = wrapText(children, i, state)
    else wrapBlock(children[i]!, state)
  }
}

export function wrapHotBlocks(tree: HastNode, state: SpawnState = newSpawnState(), now = 0): void {
  state.now = now
  const hot: HastNode[] = []
  let fresh = 0
  for (const child of tree.children ?? []) {
    if (child.type !== 'element') continue
    const start = child.position?.start?.offset
    const n = countNewIn(child, state)
    fresh += n
    if (n > 0) {
      if (start != null) state.hotUntil.set(start, now + SETTLE_LINGER_MS)
      hot.push(child)
    } else if (start != null && now < (state.hotUntil.get(start) ?? 0)) {
      hot.push(child)
    }
  }
  pace(state, fresh)
  for (const b of hot) wrapBlock(b, state)
}

export function syncSpawnMount(el: HTMLElement | null): void {
  if (!el || el.dataset.sa === undefined) return
  const startAt = Number(el.dataset.sa)
  if (!Number.isFinite(startAt)) return
  const dur = Number(el.dataset.dur || SPAWN_MS)
  const rem = Math.round(startAt - performance.now())
  if (rem <= -dur) {
    el.classList.add('cold')
    el.style.animationDelay = ''
    return
  }
  if (el.tagName === 'LI') el.style.setProperty('--li-delay', `${rem}ms`)
  else el.style.animationDelay = rem === 0 ? '' : `${rem}ms`
}

export function rehypeStreamSpawn(options?: { state?: SpawnState }) {
  const state = options?.state ?? newSpawnState()
  return (tree: HastNode): void => wrapHotBlocks(tree, state, performance.now())
}
