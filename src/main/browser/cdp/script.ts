// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { withTimeout } from '../abort'
import type { PageOp } from '../control/page-op'
import { BrowserToolError, browserError } from '../errors'
import { unlessRefused } from './lease'
import { pageData } from './page-reader'

export const SCRIPT_MS = 25_000
export const SCRIPT_RESULT_CHARS = 40_000

interface ExecutionContext {
  id: number
  origin: string
  auxData?: { frameId?: string; isDefault?: boolean }
}

interface Thrown {
  text?: string
  exception?: { description?: string; value?: unknown }
}

interface Evaluated {
  result: { value?: unknown }
  exceptionDetails?: Thrown
}

export type LocalDocument = (origin: string, frameUrl: string) => boolean

export async function runScript(op: PageOp, code: string, local: LocalDocument): Promise<string> {
  const objectId = await checkedDocument(op, local)
  const call = op.cdp.send<Evaluated>('Runtime.callFunctionOn', {
    objectId,
    functionDeclaration: wrap(code),
    awaitPromise: true,
    returnByValue: true
  })
  const out = await withinDeadline(op, call)
  if (out.exceptionDetails) throw browserError.scriptError(thrown(out.exceptionDetails))
  const text = typeof out.result.value === 'string' ? out.result.value : String(out.result.value)
  const capped = text.length > SCRIPT_RESULT_CHARS ? `${text.slice(0, SCRIPT_RESULT_CHARS)}\n[cut at ${SCRIPT_RESULT_CHARS} characters]` : text
  return pageData(op.page.url, capped)
}

async function checkedDocument(op: PageOp, local: LocalDocument): Promise<string> {
  const { frameTree } = await op.cdp.send<{ frameTree: { frame: { id: string; url?: string } } }>('Page.getFrameTree')
  const { id, url = '' } = frameTree.frame
  const context = await mainContext(op, id)
  if (!context) throw browserError.scriptLocalOnly(undefined)
  const opaque = context.origin === '://'
  if (!local(context.origin, url)) throw browserError.scriptLocalOnly(opaque && url ? url : context.origin)
  const { root } = await op.cdp.send<{ root: { nodeId: number } }>('DOM.getDocument', { depth: 0 })
  const node = await unlessRefused(
    op.cdp.send<{ object: { objectId?: string } }>('DOM.resolveNode', { nodeId: root.nodeId, executionContextId: context.id })
  )
  const objectId = node?.object.objectId
  if (!objectId) throw browserError.scriptLocalOnly(undefined)
  return objectId
}

async function mainContext(op: PageOp, frameId: string): Promise<ExecutionContext | undefined> {
  const contexts: ExecutionContext[] = []
  const off = op.handle.cdp.onEvent((method, params) => {
    if (method === 'Runtime.executionContextCreated') contexts.push((params as { context: ExecutionContext }).context)
  })
  try {
    await op.cdp.send('Runtime.enable')
  } finally {
    off()
    await op.cdp.send('Runtime.disable').catch(() => undefined)
  }
  return contexts.find((c) => c.auxData?.frameId === frameId && c.auxData.isDefault === true)
}

async function withinDeadline(op: PageOp, call: Promise<Evaluated>): Promise<Evaluated> {
  try {
    return await withTimeout(call, SCRIPT_MS, () => Promise.reject(browserError.scriptTimeout()))
  } catch (e) {
    if (!(e instanceof BrowserToolError)) throw browserError.scriptInterrupted()
    op.handle.cdp.send('Runtime.terminateExecution').catch(() => undefined)
    throw e
  }
}

function thrown(details: Thrown): string {
  const { exception } = details
  const said = exception?.description ?? (exception?.value !== undefined ? String(exception.value) : details.text)
  return (said ?? 'an error')
    .split('\n')
    .slice(0, 2)
    .map((line) => line.trim())
    .join(' ')
}

const wrap = (code: string): string => `async function () {
  const value = await (async function () {
${code}
  }).call(this)
  return (${SERIALIZE})(value)
}`

const SERIALIZE = `function (value) {
  const node = (n) => {
    if (!(n instanceof Element)) return n.nodeName
    const id = n.id ? '#' + n.id : ''
    const cls = n.classList.length ? '.' + Array.from(n.classList).join('.') : ''
    return '<' + n.tagName.toLowerCase() + id + cls + '>'
  }
  if (value === undefined) return 'undefined'
  if (typeof value === 'string') return value
  if (value instanceof Node) return node(value)
  const seen = new WeakSet()
  const json = JSON.stringify(value, (_key, v) => {
    if (v instanceof Node) return node(v)
    if (typeof v === 'bigint') return String(v)
    if (v !== null && typeof v === 'object') {
      if (seen.has(v)) return '[circular]'
      seen.add(v)
    }
    return v
  })
  return json === undefined ? String(value) : json
}`
