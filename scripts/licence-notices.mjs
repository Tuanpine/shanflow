#!/usr/bin/env node
// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const NOTICES = join(APP, 'build', 'THIRD-PARTY-NOTICES.txt')
const BEGIN = '=== BEGIN GENERATED DEPENDENCY NOTICES (scripts/licence-notices.mjs) ==='
const END = '=== END GENERATED DEPENDENCY NOTICES ==='

const BUNDLED_DEV = ['react', 'react-dom', 'zustand', 'react-markdown', 'remark-gfm', 'js-yaml', 'tailwindcss']

const PERMISSIVE = new Set([
  'MIT',
  'MIT-0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'Apache-2.0',
  'Unlicense',
  'CC0-1.0',
  'OFL-1.1',
  'Python-2.0',
  'BlueOak-1.0.0'
])
const LICENCE_FILE = /^(licen[sc]e|copying|notice)([-.].*)?(\.(md|txt))?$/i

const ACKNOWLEDGED = {
  '@anthropic-ai/claude-agent-sdk':
    'Anthropic PBC, all rights reserved; redistributed under Anthropic’s legal agreements. Reviewed 2026-11-25.'
}
const acknowledged = (name) => Object.keys(ACKNOWLEDGED).find((k) => name === k || name.startsWith(`${k}-`))

const SNIFF = [
  [/the mit license/i, 'MIT'],
  [/permission to use, copy, modify, and\/or distribute/i, 'ISC'],
  [/apache license\s*\n?\s*version 2\.0/i, 'Apache-2.0'],
  [/redistribution and use in source and binary forms.*3\. neither the name/is, 'BSD-3-Clause'],
  [/redistribution and use in source and binary forms/i, 'BSD-2-Clause'],
  [/sil open font license/i, 'OFL-1.1']
]

function tree(dev) {
  const args = ['ls', '--all', '--json', '--long=false']
  if (!dev) args.push('--omit=dev')
  const run = spawnSync('npm', args, { cwd: APP, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  return JSON.parse(run.stdout)
}

function reachable(node, roots) {
  const found = new Set()
  const index = new Map()
  const collect = (n) => {
    for (const [name, child] of Object.entries(n.dependencies || {})) {
      if (!index.has(name)) {
        index.set(name, child)
        collect(child)
      }
    }
  }
  collect(node)
  const visit = (name) => {
    if (found.has(name) || !index.has(name)) return
    found.add(name)
    for (const dep of Object.keys(index.get(name).dependencies || {})) visit(dep)
  }
  for (const r of roots) visit(r)
  return found
}

function indexInstalled(root, into = new Map(), depth = 0) {
  if (depth > 6 || !existsSync(root)) return into
  for (const entry of readdirSync(root)) {
    if (entry.startsWith('.')) continue
    const dir = join(root, entry)
    if (!statSync(dir).isDirectory()) continue
    if (entry.startsWith('@')) {
      for (const sub of readdirSync(dir)) {
        const d = join(dir, sub)
        if (statSync(d).isDirectory()) record(`${entry}/${sub}`, d, into, depth)
      }
    } else record(entry, dir, into, depth)
  }
  return into
}

function record(name, dir, into, depth) {
  if (!into.has(name) && existsSync(join(dir, 'package.json'))) into.set(name, dir)
  indexInstalled(join(dir, 'node_modules'), into, depth + 1)
}

function licenceId(pkg) {
  if (typeof pkg.license === 'string') return pkg.license
  if (pkg.license?.type) return pkg.license.type
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map((l) => l.type || l).join(' OR ')
  return ''
}

function licenceText(dir) {
  const file = readdirSync(dir).find((f) => LICENCE_FILE.test(f) && statSync(join(dir, f)).isFile())
  return file ? readFileSync(join(dir, file), 'utf8').trim() : ''
}

function copyrightLines(text, pkg) {
  const lines = text.split('\n').filter((l) => /copyright\s+(\(c\)|©|\d{4})/i.test(l))
  if (lines.length) return [...new Set(lines.map((l) => l.replace(/^[\s*/#-]+/, '').trim()))]
  const who = pkg.author?.name || (typeof pkg.author === 'string' ? pkg.author : '')
  return who ? [`Copyright (c) ${who}`] : []
}

const shape = (text) =>
  text
    .split('\n')
    .filter((l) => !/copyright\s+(\(c\)|©|\d{4})/i.test(l) && !/^\s*all rights reserved/i.test(l))
    .join('\n')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

function collect() {
  const prod = reachable(tree(false), Object.keys(tree(false).dependencies || {}))
  const full = tree(true)
  const bundled = reachable(full, BUNDLED_DEV)
  const names = [...new Set([...prod, ...bundled])].sort()
  const installed = indexInstalled(join(APP, 'node_modules'))

  const packages = []
  const review = []
  const notes = []
  for (const name of names) {
    const dir = installed.get(name)
    if (!dir) {
      notes.push(`${name}: not installed on this host, so not packed`)
      continue
    }
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    const text = licenceText(dir)
    const sniffed = text && SNIFF.find(([re]) => re.test(text))
    const id = licenceId(pkg) || (sniffed ? `${sniffed[1]} (read from the licence file)` : '')
    const url = pkg.homepage || (typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url) || ''
    const entry = { name, version: pkg.version, id, text, url: url.replace(/^git\+|\.git$/g, '') }
    entry.copyrights = copyrightLines(text, pkg)
    packages.push(entry)

    const own = acknowledged(name)
    const permissive = id
      .split(/\s+(?:OR|AND)\s+|[()]/)
      .filter(Boolean)
      .some((t) => PERMISSIVE.has(t.replace(/\(.*/, '').trim()))
    if (own) notes.push(`${name}@${pkg.version}: ${ACKNOWLEDGED[own]}`)
    else if (!id) review.push(`${name}@${pkg.version}: no licence field and no licence file`)
    else if (!permissive) review.push(`${name}@${pkg.version}: licence "${id}" is not permissive and not acknowledged`)
    else if (!text) notes.push(`${name}@${pkg.version}: declares ${id} but ships no licence file to quote`)
  }
  return { packages, review, notes }
}

function render(packages) {
  const groups = new Map()
  for (const p of packages) {
    const key = `${p.id}\u0000${shape(p.text)}`
    if (!groups.has(key)) groups.set(key, { id: p.id, text: p.text, members: [] })
    groups.get(key).members.push(p)
  }
  const ordered = [...groups.values()].sort((a, b) => b.members.length - a.members.length || a.id.localeCompare(b.id))

  const out = [
    BEGIN,
    '',
    `Generated from the installed tree; ${packages.length} packages ship inside this application.`,
    'Each block lists the packages under one licence, their copyright notices, then that licence in full.',
    ''
  ]
  for (const g of ordered) {
    out.push('-'.repeat(78), `${g.id} — ${g.members.length} package${g.members.length === 1 ? '' : 's'}`, '')
    for (const m of g.members) out.push(`  ${m.name} ${m.version}${m.url ? `  ${m.url}` : ''}`)
    const notices = [...new Set(g.members.flatMap((m) => m.copyrights))].sort()
    if (notices.length) out.push('', ...notices.map((c) => `  ${c}`))
    out.push('', g.text || `  (no licence file in the package; declared ${g.id})`, '')
  }
  out.push(END)
  return out.join('\n')
}

const { packages, review, notes } = collect()
const block = render(packages)

if (process.argv.includes('--write')) {
  const current = readFileSync(NOTICES, 'utf8')
  const at = current.indexOf(BEGIN)
  const head = at >= 0 ? current.slice(0, at) : current.replace(/\s*$/, '\n\n')
  writeFileSync(NOTICES, `${head}${block}\n`)
  console.log(`wrote ${packages.length} packages into build/THIRD-PARTY-NOTICES.txt`)
} else {
  console.log(`${packages.length} shipped packages; ${new Set(packages.map((p) => p.id)).size} distinct licence ids`)
  console.log(`generated block would be ${(block.length / 1024).toFixed(0)} KB`)
}

if (notes.length) console.log(`\nnotes (${notes.length}):\n  ${notes.join('\n  ')}`)
if (review.length) {
  console.error(`\nNEEDS REVIEW (${review.length}):\n  ${review.join('\n  ')}`)
  process.exit(1)
}
console.log('\nevery shipped package is permissive or acknowledged')
