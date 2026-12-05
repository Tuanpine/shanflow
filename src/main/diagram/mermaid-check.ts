// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
/// <reference path="./jsdom.d.ts" />
import type { DiagramCheck } from '../ports/diagram-validator'
import { invalidDiagram } from './parse-error'

type Mermaid = (typeof import('mermaid'))['default']

let mermaidReady: Promise<Mermaid> | undefined

async function loadMermaid(): Promise<Mermaid> {
  if (!('window' in globalThis)) {
    const { JSDOM } = await import('jsdom')
    const { window } = new JSDOM('')
    Object.assign(globalThis, { window, document: window.document })
  }
  const { default: mermaid } = await import('mermaid')
  mermaid.initialize({ startOnLoad: false })
  return mermaid
}

export async function checkMermaid(code: string): Promise<DiagramCheck> {
  let mermaid: Mermaid
  try {
    mermaid = await (mermaidReady ??= loadMermaid())
  } catch (err) {
    return { status: 'unchecked', reason: `mermaid failed to load: ${String(err)}` }
  }
  try {
    const { diagramType } = await mermaid.parse(code)
    return { status: 'valid', diagramType }
  } catch (err) {
    return invalidDiagram(err, code)
  }
}
