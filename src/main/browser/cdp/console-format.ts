// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ConsoleQuery } from '../../ports'
import { clip } from '../errors'
import { parseUrl } from '../local-page'
import { count, matchesAny, newest } from '../read-list'
import { pageData } from './page-reader'

export interface RemoteObject {
  type: string
  subtype?: string
  className?: string
  value?: unknown
  unserializableValue?: string
  description?: string
  objectId?: string
}

export interface OwnProperty {
  name: string
  value?: RemoteObject
  enumerable?: boolean
}

export type OwnProperties = ReadonlyMap<string, OwnProperty[]>

interface CallFrame {
  functionName: string
  url: string
  lineNumber: number
  columnNumber: number
}

interface StackTrace {
  callFrames: CallFrame[]
}

interface ApiCalled {
  type: string
  args?: RemoteObject[]
  timestamp: number
  stackTrace?: StackTrace
}

interface ExceptionThrown {
  timestamp: number
  exceptionDetails: {
    text: string
    url?: string
    lineNumber: number
    columnNumber: number
    stackTrace?: StackTrace
    exception?: RemoteObject
  }
}

interface EntryAdded {
  entry: { level: string; text: string; url?: string; lineNumber?: number; timestamp: number; stackTrace?: StackTrace }
}

export type ConsoleLevel = 'error' | 'warn' | 'info' | 'log' | 'debug'

export interface ConsoleEntry {
  level: ConsoleLevel
  time: number
  args: RemoteObject[]
  text: string
  at: string | undefined
  stack: string[]
}

const TEXT_CHARS = 1_000
const STACK_FRAMES = 3
const OBJECTS_READ = 20
const PROPS_SHOWN = 10
const NAME_CHARS = 80
const SILENT = new Set(['clear', 'endGroup'])
const LOG_LEVELS: Readonly<Record<string, ConsoleLevel>> = { error: 'error', warning: 'warn', verbose: 'debug' }
const FORMAT_SPEC = /%[sdifoOc]/g

export function consoleEntries(events: ReadonlyArray<readonly [string, unknown]>): ConsoleEntry[] {
  return events.flatMap(([method, params]) => entryOf(method, params) ?? []).sort((a, b) => a.time - b.time)
}

export function objectsToRead(entries: readonly ConsoleEntry[], onlyErrors: boolean): string[] {
  const ids: string[] = []
  for (const e of [...entries].reverse()) {
    if (onlyErrors && e.level !== 'error') continue
    for (const a of e.args) if (a.objectId !== undefined && expandable(a) && ids.length < OBJECTS_READ) ids.push(a.objectId)
  }
  return ids
}

export function formatConsole(entries: readonly ConsoleEntry[], props: OwnProperties, q: ConsoleQuery, page: { id: string; url: string }): string {
  const since = `since ${page.id}'s current document loaded`
  if (entries.length === 0) return `No console messages ${since}.`
  const lines = entries.filter((e) => !q.onlyErrors || e.level === 'error').map((e) => lineOf(e, props))
  const kept = lines.filter((line) => matchesAny(line, q.pattern))
  if (kept.length === 0) return `None of the ${count(entries.length, 'console message')} ${since} match.`
  const { shown, earlier } = newest(kept, q.limit)
  const that = kept.length < entries.length ? ' that match' : ''
  const left = earlier > 0 ? ` (${earlier} earlier not shown)` : ''
  const head = `${count(shown.length, 'console message')} since the page loaded${that}, oldest first${left}:`
  return pageData(page.url, [head, ...shown].join('\n'))
}

function entryOf(method: string, params: unknown): ConsoleEntry | undefined {
  if (method === 'Runtime.consoleAPICalled') return apiCall(params as ApiCalled)
  if (method === 'Runtime.exceptionThrown') return exception(params as ExceptionThrown)
  if (method === 'Log.entryAdded') return logEntry(params as EntryAdded)
  return undefined
}

function apiCall(p: ApiCalled): ConsoleEntry | undefined {
  if (SILENT.has(p.type)) return undefined
  return { level: apiLevel(p.type), time: p.timestamp, args: p.args ?? [], text: '', at: topOf(p.stackTrace), stack: [] }
}

function apiLevel(type: string): ConsoleLevel {
  if (type === 'error' || type === 'assert') return 'error'
  if (type === 'warning') return 'warn'
  return type === 'info' || type === 'debug' ? type : 'log'
}

function exception(p: ExceptionThrown): ConsoleEntry {
  const d = p.exceptionDetails
  const frames = d.stackTrace?.callFrames.slice(0, STACK_FRAMES) ?? []
  const text = d.exception ? `${d.text} ${headline(d.exception)}` : d.text
  const at = topOf(d.stackTrace) ?? (d.url ? place(d.url, d.lineNumber, d.columnNumber) : undefined)
  return { level: 'error', time: p.timestamp, args: [], text, at, stack: frames.map((f) => `${f.functionName || '(anonymous)'} (${where(f)})`) }
}

function logEntry(p: EntryAdded): ConsoleEntry {
  const e = p.entry
  const at = topOf(e.stackTrace) ?? (e.url ? place(e.url, e.lineNumber) : undefined)
  return { level: LOG_LEVELS[e.level] ?? 'info', time: e.timestamp, args: [], text: e.text, at, stack: [] }
}

function lineOf(e: ConsoleEntry, props: OwnProperties): string {
  const text = clip(e.args.length > 0 ? messageOf(e.args, props) : e.text, TEXT_CHARS)
  const head = `${e.level.padEnd(5)}  ${text}${e.at ? `  ${e.at}` : ''}`
  return [head, ...e.stack.map((frame) => `    at ${frame}`)].join('\n')
}

function messageOf(args: readonly RemoteObject[], props: OwnProperties): string {
  const [first, ...rest] = args
  if (first?.type !== 'string' || typeof first.value !== 'string') return args.map((a) => shown(a, props)).join(' ')
  const queue = [...rest]
  const head = first.value.replace(FORMAT_SPEC, (spec) => {
    const arg = queue.shift()
    if (!arg) return spec
    return spec === '%c' ? '' : shown(arg, props)
  })
  return [head, ...queue.map((a) => shown(a, props))].join(' ')
}

function shown(o: RemoteObject, props: OwnProperties, nested = false): string {
  const own = !nested && o.objectId !== undefined ? props.get(o.objectId) : undefined
  if (own) return objectWith(o, own)
  if (o.type === 'string') return nested ? JSON.stringify(o.value) : String(o.value)
  return o.unserializableValue ?? described(o)
}

function described(o: RemoteObject): string {
  if (o.subtype === 'null') return 'null'
  if (o.type === 'undefined') return 'undefined'
  if (o.type === 'function') return clip(firstLine(o.description ?? 'function'), NAME_CHARS)
  return o.description ?? o.className ?? String(o.value)
}

function objectWith(o: RemoteObject, own: readonly OwnProperty[]): string {
  const listed = own.flatMap((p) => (p.value !== undefined && p.enumerable !== false ? [{ name: p.name, value: p.value }] : []))
  const array = o.subtype === 'array'
  const parts = listed.slice(0, PROPS_SHOWN).map((p) => (array ? '' : `${p.name}: `) + shown(p.value, NO_PROPS, true))
  if (listed.length > PROPS_SHOWN) parts.push('…')
  if (array) return `[${parts.join(', ')}]`
  const name = o.className && o.className !== 'Object' ? `${o.className} ` : ''
  return `${name}{${parts.join(', ')}}`
}

const NO_PROPS: OwnProperties = new Map()

function expandable(o: RemoteObject): boolean {
  return o.type === 'object' && (o.subtype === undefined || o.subtype === 'array')
}

function headline(o: RemoteObject): string {
  return o.subtype === 'error' ? firstLine(o.description ?? 'Error') : shown(o, NO_PROPS)
}

function topOf(trace: StackTrace | undefined): string | undefined {
  const top = trace?.callFrames[0]
  return top ? where(top) : undefined
}

function where(f: CallFrame): string {
  return place(f.url, f.lineNumber, f.columnNumber)
}

function place(url: string, line?: number, column?: number): string {
  const at = line === undefined ? '' : `:${line + 1}${column === undefined ? '' : `:${column + 1}`}`
  return `${shortName(url)}${at}`
}

function shortName(url: string): string {
  if (url === '') return '(eval)'
  const u = parseUrl(url)
  return clip((u && (u.pathname.split('/').pop() || u.host)) || url, NAME_CHARS)
}

function firstLine(text: string): string {
  return text.split('\n', 1)[0] ?? ''
}
