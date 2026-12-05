// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { promisify } from 'util'
import type { PrDraft, PrParticipant } from '@shared/protocol'

const exec = promisify(execFile)

export async function createPr(cwd: string, draft: PrDraft): Promise<void> {
  const title = draft.title.trim()
  const args = title
    ? ['pr', 'create', '--title', title, '--body', draft.body]
    : ['pr', 'create', '--fill']
  const base = draft.base?.trim()
  if (base) args.push('--base', base)
  if (draft.draft) args.push('--draft')
  for (const login of draft.reviewers ?? []) args.push('--reviewer', login)
  for (const login of draft.assignees ?? []) args.push('--assignee', login)
  await exec('gh', args, { cwd })
}

interface GhUser {
  login?: unknown
  name?: unknown
}

export function parsePrParticipants(stdout: string): PrParticipant[] {
  const raw: unknown = JSON.parse(stdout)
  if (!Array.isArray(raw)) return []
  return (raw as GhUser[]).flatMap((u) => {
    if (typeof u?.login !== 'string') return []
    const participant: PrParticipant = { login: u.login }
    if (typeof u.name === 'string' && u.name) participant.name = u.name
    return [participant]
  })
}

export async function listPrParticipants(cwd: string): Promise<PrParticipant[]> {
  try {
    const { stdout } = await exec('gh', ['api', '--paginate', 'repos/{owner}/{repo}/assignees'], {
      cwd,
      maxBuffer: 32 * 1024 * 1024
    })
    return parsePrParticipants(stdout)
  } catch {
    return []
  }
}
