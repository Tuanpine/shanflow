// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useSyncExternalStore } from 'react'
import type { createLowlight, common } from 'lowlight'

type Lowlight = ReturnType<typeof createLowlight>
let instance: Lowlight | null = null
let loadPromise: Promise<void> | null = null
const readyListeners = new Set<() => void>()

function loadLowlight(): void {
  if (instance || loadPromise) return
  loadPromise = import('lowlight').then(({ createLowlight: create, common: grammars }) => {
    instance = create(grammars)
    for (const cb of readyListeners) cb()
  })
}

function subscribeReady(cb: () => void): () => void {
  readyListeners.add(cb)
  return () => readyListeners.delete(cb)
}

export function isHighlightReady(): boolean {
  return instance != null
}

export function useHighlightReady(): boolean {
  return useSyncExternalStore(subscribeReady, isHighlightReady, isHighlightReady)
}

export function whenHighlightReady(): Promise<void> {
  if (instance) return Promise.resolve()
  loadLowlight()
  return new Promise((resolve) => {
    const unsub = subscribeReady(() => {
      unsub()
      resolve()
    })
  })
}

type Root = ReturnType<Lowlight['highlight']>
type Node = Root['children'][number]

export interface Token {
  text: string
  cls: string
}
export type Line = Token[]

const SCOPE: Record<string, string> = {
  keyword: 'sy-kw',
  literal: 'sy-kw',
  boolean: 'sy-kw',
  type: 'sy-type',
  built_in: 'sy-type',
  class: 'sy-type',
  class_: 'sy-type',
  title: 'sy-fn',
  function: 'sy-fn',
  function_: 'sy-fn',
  string: 'sy-str',
  regexp: 'sy-str',
  subst: 'sy-str',
  char: 'sy-str',
  escape_: 'sy-str',
  number: 'sy-num',
  comment: 'sy-com',
  quote: 'sy-com',
  doctag: 'sy-com',
  attr: 'sy-attr',
  attribute: 'sy-attr',
  property: 'sy-attr',
  name: 'sy-attr',
  params: 'sy-attr',
  variable: 'sy-attr',
  symbol: 'sy-attr',
  'template-variable': 'sy-attr',
  'selector-tag': 'sy-attr',
  'selector-id': 'sy-attr',
  'selector-class': 'sy-attr',
  'selector-attr': 'sy-attr',
  'selector-pseudo': 'sy-attr',
  punctuation: 'sy-punct',
  operator: 'sy-punct',
  meta: 'sy-punct',
  tag: 'sy-punct',
  bullet: 'sy-punct',
  section: 'sy-kw',
  code: 'sy-str',
  link: 'sy-fn'
}

const stripPrefix = (c: string): string => c.replace(/^hljs-/, '')

function normalizeClasses(cn: unknown): string[] {
  if (typeof cn === 'string') return cn.split(/\s+/).filter(Boolean).map(stripPrefix)
  if (Array.isArray(cn)) return cn.map((c) => stripPrefix(String(c)))
  return []
}

export function mapScope(classes: string[]): string {
  let cls = ''
  for (const c of classes) {
    const bucket = SCOPE[c]
    if (bucket) cls = bucket
  }
  return cls
}

function pushText(lines: Line[], text: string, cls: string): void {
  const parts = text.split('\n')
  parts.forEach((part, i) => {
    if (i > 0) lines.push([])
    if (part.length) lines[lines.length - 1]!.push({ text: part, cls })
  })
}

function walk(node: Node, stack: string[], lines: Line[]): void {
  if (node.type === 'text') {
    pushText(lines, node.value, mapScope(stack))
    return
  }
  if (node.type === 'element') {
    const own = normalizeClasses(node.properties?.className)
    const next = own.length ? stack.concat(own) : stack
    for (const child of node.children) walk(child as Node, next, lines)
  }
}

function plainLines(code: string): Line[] {
  return code.split('\n').map((t) => (t.length ? [{ text: t, cls: '' }] : []))
}

function tokenizeOrPlain(code: string, lang: string): Line[] {
  if (!lang || lang === 'plain') return plainLines(code)
  if (!instance) {
    loadLowlight()
    return plainLines(code)
  }
  if (!instance.registered(lang)) return plainLines(code)
  let root: Root
  try {
    root = instance.highlight(lang, code)
  } catch {
    return plainLines(code)
  }
  const lines: Line[] = [[]]
  for (const child of root.children) walk(child, [], lines)
  return lines
}

export function highlightLines(code: string, lang: string): Line[] {
  return tokenizeOrPlain(code, lang)
}

export function toLines(code: string, lang: string): Line[] {
  const lines = tokenizeOrPlain(code, lang)
  if (lines.length > 1 && lines[lines.length - 1]?.length === 0) lines.pop()
  return lines
}
