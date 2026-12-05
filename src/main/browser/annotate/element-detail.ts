// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserElementComponent, BrowserElementDetail } from '@shared/protocol'
import type { Cdp } from '../cdp/lease'
import { DETAIL_ATTRIBUTES, DETAIL_STYLES, READ_DETAIL } from './detail-script'

const GROUP = 'annotate-detail'
const FRAMEWORKS = new Set<BrowserElementComponent['framework']>(['react', 'vue', 'svelte', 'angular'])

export async function readDetail(cdp: Cdp, backendNodeId: number, secret: boolean): Promise<BrowserElementDetail | undefined> {
  try {
    const { object } = await cdp.send<{ object: { objectId?: string } }>('DOM.resolveNode', { backendNodeId, objectGroup: GROUP })
    if (!object.objectId) return undefined
    const { result } = await cdp.send<{ result: { value?: unknown } }>('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: READ_DETAIL,
      arguments: [{ value: secret }, { value: DETAIL_ATTRIBUTES }, { value: DETAIL_STYLES }],
      returnByValue: true
    })
    return detailOf(result.value)
  } catch {
    return undefined
  } finally {
    void cdp.send('Runtime.releaseObjectGroup', { objectGroup: GROUP }).catch(() => {})
  }
}

type Bag = Record<string, unknown>

const isBag = (v: unknown): v is Bag => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v ? (v.length > max ? `${v.slice(0, max)}…` : v) : undefined)
const texts = (v: unknown, count: number, max: number): string[] =>
  Array.isArray(v) ? v.flatMap((s) => text(s, max) ?? []).slice(0, count) : []

function picked(v: unknown, keys: readonly string[], max: number): Record<string, string> {
  if (!isBag(v)) return {}
  return Object.fromEntries(keys.flatMap((k) => {
    const s = text(v[k], max)
    return s === undefined ? [] : [[k, s]]
  }))
}

export function detailOf(v: unknown): BrowserElementDetail | undefined {
  if (!isBag(v)) return undefined
  const optional = { id: text(v.id, 120), path: text(v.path, 400), html: text(v.html, 2001), siblings: text(v.siblings, 2001), component: componentOf(v.component) }
  return {
    classes: texts(v.classes, 20, 80),
    attributes: picked(v.attributes, DETAIL_ATTRIBUTES, 201),
    styles: picked(v.styles, DETAIL_STYLES, 120),
    ...Object.fromEntries(Object.entries(optional).filter(([, x]) => x !== undefined))
  }
}

function componentOf(v: unknown): BrowserElementComponent | undefined {
  if (!isBag(v) || !FRAMEWORKS.has(v.framework as BrowserElementComponent['framework'])) return undefined
  const name = text(v.name, 120)
  if (!name) return undefined
  const file = text(v.file, 300)
  const owners = texts(v.owners, 5, 120)
  return { framework: v.framework as BrowserElementComponent['framework'], name, ...(file ? { file } : {}), ...(owners.length ? { owners } : {}) }
}
