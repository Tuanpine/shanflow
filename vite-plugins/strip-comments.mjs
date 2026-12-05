// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createRequire } from 'node:module'
import { extname } from 'node:path'

const KEEP = [
  /^\/\/\/\s*<(reference|amd-)/,
  /^\/[/*]\s*@ts-(expect-error|ignore|nocheck|check)\b/,
  /[#@]__(PURE|NO_SIDE_EFFECTS)__/,
  /@vite-ignore/,
  /^\/\*!|@license|@preserve/,
  /^\/[/*]\s*@jsx/
]

export function commentStripper(typescriptFrom) {
  const ts = createRequire(typescriptFrom)('typescript')
  const KIND = { '.ts': ts.ScriptKind.TS, '.mts': ts.ScriptKind.TS, '.tsx': ts.ScriptKind.TSX, '.js': ts.ScriptKind.JSX, '.mjs': ts.ScriptKind.JS, '.cjs': ts.ScriptKind.JS }
  const isJsDoc = (k) => k >= ts.SyntaxKind.FirstJSDocNode && k <= ts.SyntaxKind.LastJSDocNode
  const isJsxText = (k) => k === ts.SyntaxKind.JsxText || k === ts.SyntaxKind.JsxTextAllWhiteSpaces

  function codeComments(file, text) {
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, KIND[extname(file)])
    const found = new Map()
    const add = (ranges) => ranges?.forEach((r) => found.set(r.pos, r.end))
    const visit = (node) => {
      if (isJsDoc(node.kind)) return
      const kids = node.getChildren(sf)
      if (kids.length) return kids.forEach(visit)
      if (isJsxText(node.kind)) return
      add(ts.getLeadingCommentRanges(text, node.pos))
      add(ts.getTrailingCommentRanges(text, node.pos))
    }
    visit(sf)
    return [...found].map(([pos, end]) => ({ pos, end }))
  }

  return (file, text) => {
    const ext = extname(file)
    if (KIND[ext] !== undefined) return cut(text, codeComments(file, text))
    if (ext === '.css') return cut(text, cssComments(text))
    if (['.sh', '.bash', '.zsh', '.ps1'].includes(ext)) return text.replace(/^[ \t]*#(?!!).*\n/gm, '')
    return text
  }
}

function cssComments(text) {
  const out = []
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"' || c === "'") {
      for (i++; i < text.length && text[i] !== c; i++) if (text[i] === '\\') i++
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2)
      const stop = end < 0 ? text.length : end + 2
      out.push({ pos: i, end: stop })
      i = stop - 1
    }
  }
  return out
}

const blank = (s) => /^[ \t]*$/.test(s)

function cut(text, ranges) {
  let out = text
  for (const { pos, end } of ranges.sort((a, b) => b.pos - a.pos)) {
    const body = out.slice(pos, end)
    if (KEEP.some((re) => re.test(body))) continue
    const lineStart = out.lastIndexOf('\n', pos - 1) + 1
    let lineEnd = out.indexOf('\n', end)
    if (lineEnd < 0) lineEnd = out.length
    const before = out.slice(lineStart, pos)
    const after = out.slice(end, lineEnd)
    if (blank(before) && blank(after)) {
      let from = lineStart
      let to = Math.min(lineEnd + 1, out.length)
      const prevBlank = from >= 2 && out[from - 1] === '\n' && blank(out.slice(out.lastIndexOf('\n', from - 2) + 1, from - 1))
      const nextLineEnd = out.indexOf('\n', to)
      const nextBlank = to < out.length && blank(out.slice(to, nextLineEnd < 0 ? out.length : nextLineEnd))
      if ((prevBlank || from === 0) && nextBlank) to = nextLineEnd < 0 ? out.length : nextLineEnd + 1
      out = out.slice(0, from) + out.slice(to)
    } else if (blank(after)) {
      out = out.slice(0, pos).replace(/[ \t]+$/, '') + out.slice(end)
    } else {
      let head = out.slice(0, pos)
      const right = out[end] ?? ''
      if (/[,;)\]}]/.test(right)) head = head.replace(/[ \t]+$/, '')
      const gap = body.includes('\n') ? '\n' : fuses(head.at(-1) ?? '', right) ? ' ' : ''
      out = head + gap + out.slice(end)
    }
  }
  return out
}

const fuses = (l, r) => (/[\w$]/.test(l) && /[\w$]/.test(r)) || (/[+\-*/<>=&|!?.%^~:]/.test(l) && /[+\-*/<>=&|!?.%^~:]/.test(r))
