// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserAnnotTarget, BrowserBox, BrowserBoxes } from '@shared/protocol'
import { logger } from '../../platform/logger'
import type { AxNode } from '../cdp/ax-format'
import type { Cdp } from '../cdp/lease'
import type { LayoutMetrics } from '../cdp/frames'
import { readDetail } from './element-detail'
import { pickTarget } from './pick-target'

interface DomNode {
  nodeName: string
  localName?: string
  nodeValue?: string
  attributes?: string[]
  children?: DomNode[]
}

interface Link {
  node: number
  ax: AxNode | undefined
}

const MAX_CHAIN = 8
const GROUP = 'annotate-parent'
const TEXT_CAP = 200
const EDITABLE = new Set(['textbox', 'searchbox', 'combobox'])
const UNSEEN = new Set(['script', 'style', 'noscript', 'template'])

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const tagOf = (n: DomNode): string => (n.nodeName === '#text' ? '#text' : (n.localName ?? n.nodeName.toLowerCase()))

export async function probeTarget(cdp: Cdp, x: number, y: number, detail = false): Promise<BrowserAnnotTarget | null> {
  try {
    return await probe(cdp, x, y, detail)
  } catch (e) {
    const said = e instanceof Error ? e.message : String(e)
    if (said !== lastFailure) logger('browser').warn(`annotate read failed: ${said}`)
    lastFailure = said
    return null
  }
}

let lastFailure = ''

export async function readBoxes(cdp: Cdp, nodes: number[]): Promise<BrowserBoxes | null> {
  const box = (backendNodeId: number): Promise<BrowserBox | null> =>
    cdp
      .send<{ model: { border: number[] } }>('DOM.getBoxModel', { backendNodeId })
      .then(({ model }) => boxOf(model.border))
      .catch(() => null)
  try {
    const [metrics, boxes] = await Promise.all([cdp.send<LayoutMetrics>('Page.getLayoutMetrics'), Promise.all(nodes.map(box))])
    return { boxes, scroll: { x: metrics.cssVisualViewport.pageX, y: metrics.cssVisualViewport.pageY } }
  } catch {
    return null
  }
}

async function probe(cdp: Cdp, x: number, y: number, detail: boolean): Promise<BrowserAnnotTarget | null> {
  const view = (await cdp.send<LayoutMetrics>('Page.getLayoutMetrics')).cssVisualViewport
  const at = { x: Math.floor(x + view.pageX), y: Math.floor(y + view.pageY), includeUserAgentShadowDOM: false, ignorePointerEventsNone: false }
  const { backendNodeId } = await cdp.send<{ backendNodeId: number }>('DOM.getNodeForLocation', at)
  const links = await chainOf(cdp, backendNodeId)
  const doms = await Promise.all(links.map((l) => describe(cdp, l.node, 0)))
  const role = (i: number): string => str(links[i]?.ax?.role?.value)
  const index = pickTarget(doms.map((d, i) => ({ tag: tagOf(d), role: role(i), ignored: links[i]?.ax?.ignored === true })))
  const chosen = index === null ? undefined : links[index]
  if (!chosen) return null
  const dom = await describe(cdp, chosen.node, 4)
  const [{ model }, metrics] = await Promise.all([
    cdp.send<{ model: { border: number[] } }>('DOM.getBoxModel', { backendNodeId: chosen.node }),
    cdp.send<LayoutMetrics>('Page.getLayoutMetrics')
  ])
  const name = collapse(str(chosen.ax?.name?.value))
  const secret = doms.some((d, i) => i >= index! && (EDITABLE.has(role(i)) || editable(d)))
  const text = secret ? '' : collapse(textOf(dom)).slice(0, TEXT_CAP)
  const more = detail ? await readDetail(cdp, chosen.node, secret) : undefined
  return {
    role: role(index!) || 'generic',
    tag: tagOf(dom),
    name: name || text,
    text: !name || text === name ? '' : text,
    node: chosen.node,
    box: boxOf(model.border),
    scroll: { x: metrics.cssVisualViewport.pageX, y: metrics.cssVisualViewport.pageY },
    ...(more ? { detail: more } : {})
  }
}

async function chainOf(cdp: Cdp, hit: number, depth = 0): Promise<Link[]> {
  const links = await axChain(cdp, hit)
  if (links.length > 1 || links[0]?.ax?.role?.value === 'RootWebArea' || depth >= MAX_CHAIN) return links
  const parent = await domParent(cdp, hit)
  return parent === undefined ? links : [...links, ...(await chainOf(cdp, parent, depth + 1))].slice(0, MAX_CHAIN)
}

async function domParent(cdp: Cdp, node: number): Promise<number | undefined> {
  try {
    const { object } = await cdp.send<{ object: { objectId?: string } }>('DOM.resolveNode', { backendNodeId: node, objectGroup: GROUP })
    const { result } = await cdp.send<{ result: { objectId?: string } }>('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { return this.parentElement }'
    })
    if (!result.objectId) return undefined
    return (await cdp.send<{ node: { backendNodeId: number } }>('DOM.describeNode', { objectId: result.objectId })).node.backendNodeId
  } catch {
    return undefined
  } finally {
    void cdp.send('Runtime.releaseObjectGroup', { objectGroup: GROUP }).catch(() => {})
  }
}

async function axChain(cdp: Cdp, hit: number): Promise<Link[]> {
  const { nodes } = await cdp.send<{ nodes: AxNode[] }>('Accessibility.getPartialAXTree', { backendNodeId: hit, fetchRelatives: true })
  const byId = new Map(nodes.map((n) => [n.nodeId, n]))
  const at = nodes.findIndex((n) => n.backendDOMNodeId === hit)
  let ax: AxNode | undefined = nodes[at]
  const links: Link[] = ax ? [] : [{ node: hit, ax: undefined }]
  let up = ax && ax.parentId === undefined && ax.role?.value !== 'RootWebArea' ? nodes[at + 1] : undefined
  while (ax && links.length < MAX_CHAIN) {
    if (ax.backendDOMNodeId !== undefined) links.push({ node: ax.backendDOMNodeId, ax })
    ax = up ?? (ax.parentId === undefined ? undefined : byId.get(ax.parentId))
    up = undefined
  }
  return links
}

async function describe(cdp: Cdp, backendNodeId: number, depth: number): Promise<DomNode> {
  return (await cdp.send<{ node: DomNode }>('DOM.describeNode', { backendNodeId, depth })).node
}

function textOf(n: DomNode): string {
  if (n.nodeName === '#text') return n.nodeValue ?? ''
  return UNSEEN.has(tagOf(n)) ? '' : (n.children ?? []).map(textOf).join(' ')
}

function editable(n: DomNode): boolean {
  const attrs = n.attributes ?? []
  const i = attrs.indexOf('contenteditable')
  return i >= 0 && i % 2 === 0 && attrs[i + 1] !== 'false'
}

const collapse = (s: string): string => s.replace(/\s+/g, ' ').trim()

function boxOf(quad: number[]): BrowserBox {
  const xs = [quad[0], quad[2], quad[4], quad[6]].map((v) => v ?? 0)
  const ys = [quad[1], quad[3], quad[5], quad[7]].map((v) => v ?? 0)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}
