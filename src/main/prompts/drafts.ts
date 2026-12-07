// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import draftYaml from './draft-commit.yaml'
import draftPrYaml from './draft-pr.yaml'
import { definePromptFile } from './loader'

const C = definePromptFile(draftYaml, 'draft-commit')
const PR = definePromptFile(draftPrYaml, 'draft-pr')

export function buildDraftPrompt(ctx: { diff: string; recentSubjects: string[] }): string {
  const subjects = ctx.recentSubjects.length
    ? ctx.recentSubjects.map((s) => `- ${s}`).join('\n')
    : C.render('no-subjects')
  const diff = ctx.diff.trim() || C.render('no-diff')
  return C.render('main', { subjects, diff })
}

export function cleanMessage(text: string): string | null {
  let out = text.trim()
  if (!out) return null
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim()
  out = out.replace(/^commit message:\s*/i, '').trim()
  return out || null
}

export function buildDraftPrPrompt(ctx: { diff: string; recentSubjects: string[] }): string {
  const subjects = ctx.recentSubjects.length
    ? ctx.recentSubjects.map((s) => `- ${s}`).join('\n')
    : PR.render('no-subjects')
  const diff = ctx.diff.trim() || PR.render('no-diff')
  return PR.render('main', { subjects, diff })
}

export function cleanTitle(line: string): string {
  return line
    .trim()
    .replace(/^#+\s*/, '')
    .replace(/^title:\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .trim()
}

export function parsePr(text: string): { title: string; body: string } | null {
  let out = text.trim()
  if (!out) return null
  out = out.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '').trim()
  const nl = out.indexOf('\n')
  const title = cleanTitle(nl === -1 ? out : out.slice(0, nl))
  const body = nl === -1 ? '' : out.slice(nl + 1).trim()
  return title ? { title, body } : null
}
