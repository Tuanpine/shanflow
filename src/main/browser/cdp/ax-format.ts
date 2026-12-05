// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface AxValue {
  value?: unknown
}

export interface AxNode {
  nodeId: string
  ignored?: boolean
  role?: AxValue
  name?: AxValue
  value?: AxValue
  properties?: Array<{ name: string; value: AxValue }>
  childIds?: string[]
  parentId?: string
  backendDOMNodeId?: number
}

export interface RefTarget {
  backendNodeId: number
  role: string
  name: string
}

export interface AxLine {
  depth: number
  body: string
  ref: string | undefined
}

export interface TreeOptions {
  filter: 'interactive' | 'all'
  depth: number
  from: number | undefined
}

export const INTERACTIVE: ReadonlySet<string> = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'checkbox',
  'radio',
  'switch',
  'combobox',
  'listbox',
  'option',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'tab',
  'slider',
  'spinbutton',
  'treeitem'
])

export class RefBook {
  private readonly byNode = new Map<number, number>()
  private readonly targets = new Map<number, RefTarget>()

  public refFor(target: RefTarget): string {
    let n = this.byNode.get(target.backendNodeId)
    if (n === undefined) {
      n = this.byNode.size + 1
      this.byNode.set(target.backendNodeId, n)
    }
    this.targets.set(n, target)
    return `ref_${n}`
  }

  public target(ref: string): RefTarget | undefined {
    const n = /^ref_(\d+)$/.exec(ref.trim())?.[1]
    return n === undefined ? undefined : this.targets.get(Number(n))
  }
}

export function describeRef(ref: string, target: RefTarget): string {
  return `${ref} (${target.role}${target.name ? ` "${target.name}"` : ''})`
}

export function axLines(nodes: AxNode[], book: RefBook, opts: TreeOptions): AxLine[] | undefined {
  const byId = new Map(nodes.map((n) => [n.nodeId, n] as const))
  const start = opts.from === undefined ? rootOf(nodes) : nodes.find((n) => n.backendDOMNodeId === opts.from)
  if (!start) return opts.from === undefined ? [] : undefined
  const out: AxLine[] = []
  const flat = opts.filter === 'interactive'
  const visit = (node: AxNode, depth: number): void => {
    const shown = isShown(node) && (!flat || INTERACTIVE.has(roleOf(node)))
    if (shown) out.push(lineOf(node, flat ? 0 : depth, book))
    const next = shown ? depth + 1 : depth
    if (!flat && next >= opts.depth) return
    for (const id of node.childIds ?? []) {
      const child = byId.get(id)
      if (child) visit(child, next)
    }
  }
  visit(start, 0)
  return out
}

export function renderLine(line: AxLine): string {
  return `${'  '.repeat(line.depth)}${line.body}${line.ref ? ` [${line.ref}]` : ''}`
}

export function cutLines(lines: string[], maxChars: number, hint: string): string {
  const kept: string[] = []
  let size = 0
  for (const line of lines) {
    size += line.length + 1
    if (size > maxChars) return [...kept, `[cut at ${maxChars} characters${hint}]`].join('\n')
    kept.push(line)
  }
  return kept.join('\n')
}

function rootOf(nodes: AxNode[]): AxNode | undefined {
  return nodes.find((n) => n.parentId === undefined) ?? nodes[0]
}

function isShown(node: AxNode): boolean {
  if (node.ignored) return false
  const role = roleOf(node)
  if (role === 'InlineTextBox') return false
  return !((role === 'generic' || role === 'none') && !textOf(node.name))
}

function lineOf(node: AxNode, depth: number, book: RefBook): AxLine {
  const role = roleOf(node) === 'StaticText' ? 'text' : roleOf(node)
  const name = textOf(node.name)
  const value = textOf(node.value)
  const body = `${role}${name ? ` "${name}"` : ''}${value ? ` = "${value}"` : ''}${statesOf(node)}`
  const id = node.backendDOMNodeId
  return { depth, body, ref: id === undefined ? undefined : book.refFor({ backendNodeId: id, role, name }) }
}

function roleOf(node: AxNode): string {
  return textOf(node.role) || 'unknown'
}

function textOf(v: AxValue | undefined): string {
  const raw = v?.value
  return typeof raw === 'string' || typeof raw === 'number' ? String(raw).trim() : ''
}

function statesOf(node: AxNode): string {
  const prop = (name: string): unknown => node.properties?.find((p) => p.name === name)?.value.value
  const states: string[] = []
  if (prop('checked') === 'true' || prop('checked') === true) states.push('checked')
  if (prop('disabled') === true) states.push('disabled')
  if (prop('expanded') !== undefined) states.push(prop('expanded') === true ? 'expanded' : 'collapsed')
  if (prop('focused') === true) states.push('focused')
  return states.map((s) => ` (${s})`).join('')
}
