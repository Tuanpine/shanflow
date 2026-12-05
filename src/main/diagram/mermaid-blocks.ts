// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const FENCE_OPEN = /^( *)(`{3,}|~{3,})(.*)$/

interface Fence {
  indent: number
  marker: string
  mermaid: boolean
  body: string[]
}

export function extractMermaidBlocks(text: string): string[] {
  return fences(text)
    .filter((fence) => fence.mermaid)
    .map((fence) => fence.body.join('\n'))
}

function fences(text: string): Fence[] {
  const found: Fence[] = []
  let open: Fence | undefined
  for (const line of text.split(/\r?\n/)) {
    if (!open) open = openFence(line)
    else if (!closes(line, open.marker)) open.body.push(dedent(line, open.indent))
    else {
      found.push(open)
      open = undefined
    }
  }
  return open ? [...found, open] : found
}

function openFence(line: string): Fence | undefined {
  const [, indent = '', marker = '', info = ''] = FENCE_OPEN.exec(line) ?? []
  if (!marker || (marker.startsWith('`') && info.includes('`'))) return undefined
  return { indent: indent.length, marker, mermaid: info.trim().split(/\s+/)[0] === 'mermaid', body: [] }
}

function closes(line: string, marker: string): boolean {
  const t = line.trim()
  return t.length >= marker.length && t === marker.charAt(0).repeat(t.length)
}

function dedent(line: string, indent: number): string {
  let i = 0
  while (i < indent && line[i] === ' ') i++
  return line.slice(i)
}
