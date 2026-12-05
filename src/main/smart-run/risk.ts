// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunAsk, SmartRunGate } from '@shared/protocol'

const LEAVES_OR_DESTROYS: readonly RegExp[] = [
  /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^;&|]*https?:\/\/(?!(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?:[:/\s]|$))/i,
  /\b(?:curl|wget|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^;&]*\|\s*(?:sudo\s+)?(?:(?:ba|z|da)?sh|iex|Invoke-Expression)\b/i,
  /\bssh\s+\S/,
  /\b(?:scp|rsync)\b[^;&|]*\s(?:[\w.-]+@)?[\w.-]+:/,
  /\bgit\s+push\b/,
  /\bdocker\s+push\b/,
  /\bkubectl\s+(?:apply|delete)\b/,
  /\bterraform\s+(?:apply|destroy)\b/,
  /\b(?:deploy|publish)\b/i
]

const DELETE = /\b(rm|rd|rmdir|del|Remove-Item)\s+([^;&|]+)/gi
const RECURSIVE = /^(?:-[dfivx]*r[dfivx]*|--recursive|-recurse|(?:\/\w)*\/s(?:\/\w)*)$/i
const BUILD_DIRS = new Set([
  'dist',
  'build',
  'out',
  'target',
  'coverage',
  'node_modules',
  'release',
  'tmp',
  '.next',
  '.nuxt',
  '.turbo',
  '.cache',
  '__pycache__'
])

export function commandLooksRisky(command: string): boolean {
  return LEAVES_OR_DESTROYS.some((re) => re.test(command)) || removesBeyondBuildOutput(command)
}

export function stepsLookRisky(steps: readonly string[]): boolean {
  return steps.some(commandLooksRisky)
}

const DESTROYS: readonly RegExp[] = [
  /\bgit\s+push\b[^;&|]*\s(?:-f|--force(?:-with-lease)?)(?=[\s=]|$)/,
  /\bkubectl\s+delete\b/,
  /\bterraform\s+destroy\b/
]

export function commandDestroys(command: string): boolean {
  return DESTROYS.some((re) => re.test(command)) || removesBeyondBuildOutput(command)
}

export function gatesOf(v: unknown): SmartRunGate[] {
  if (!Array.isArray(v)) return []
  const line = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')
  return v.flatMap((g: Record<string, unknown> | null) => {
    const [step = '', ask = '', fact = '', verb = ''] = [g?.step, g?.ask, g?.fact, g?.verb].map(line)
    return step && ask && verb ? [{ step, ask, fact, verb }] : []
  })
}

export function asksOf(run: { steps: string[]; risk: boolean; gates: SmartRunGate[] }): SmartRunAsk[] {
  const worded = (s: string): SmartRunGate | undefined => run.gates.find((g) => g.step === s)
  const steps = [...new Set(run.steps)]
  const risky = steps.filter((s) => worded(s) || commandLooksRisky(s))
  return (risky.length || !run.risk ? risky : steps).map((step) => ({
    ...(worded(step) ?? { step, ask: `Run \`${step}\`?`, fact: '', verb: 'Run' }),
    ...(commandDestroys(step) ? { destroys: true } : {})
  }))
}

function removesBeyondBuildOutput(command: string): boolean {
  for (const [, verb = '', args = ''] of command.matchAll(DELETE)) {
    const words = args.trim().split(/\s+/)
    if (!words.some((w) => RECURSIVE.test(w))) continue
    const targets = words.filter((w) => !isFlag(w, verb))
    if (targets.some((t) => !BUILD_DIRS.has(lastSegment(t)))) return true
  }
  return false
}

const isFlag = (word: string, verb: string): boolean =>
  word.startsWith('-') || (verb.toLowerCase() !== 'rm' && /^(?:\/\w)+$/.test(word))

const lastSegment = (path: string): string => path.replace(/[\\/]\*?$/, '').split(/[\\/]/).pop() ?? ''
