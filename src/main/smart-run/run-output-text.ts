// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RunOutput } from './smart-run-engine'

const READ_CAP = 24_000

export function outputText(out: RunOutput | undefined, step: number | null): string {
  if (!out) return "The run has no output yet: it hasn't run since the app started."
  if (step !== null && !(step >= 0 && step < out.steps.length))
    return `There is no step ${step + 1}: the run has ${out.steps.length}.`
  const picked = step === null ? out.steps.map((_, i) => i) : [step]
  const cap = Math.floor(READ_CAP / picked.length)
  return picked
    .map((i) => {
      const text = out.outputs[i] ?? ''
      const body = !text.trim()
        ? '(it printed nothing, or it did not run)'
        : text.length > cap
          ? `(earlier output cut)\n${text.slice(-cap)}`
          : text
      return `Step ${i + 1} of ${out.steps.length} · ${out.steps[i]}\n${body}`
    })
    .join('\n\n')
}

export function fenced(text: string): string {
  const longest = Math.max(2, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length))
  const fence = '`'.repeat(longest + 1)
  return `${fence}\n${text.replace(/\n+$/, '')}\n${fence}`
}
