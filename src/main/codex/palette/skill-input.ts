// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { UserInput } from '../server/protocol/v2/UserInput'
import type { RpcConnection } from '../server/rpc'

const SLASH_WORD = /(?:^|\s)\/([A-Za-z0-9][\w.-]*)(?=\s|$)/g

export async function skillInputs(rpc: RpcConnection, cwd: string, prompt: string): Promise<UserInput[]> {
  const words = new Set([...prompt.matchAll(SLASH_WORD)].map((m) => m[1]!))
  if (!words.size) return []
  const listed = await rpc.request('skills/list', { cwds: [cwd] }).catch(() => ({ data: [] }))
  const picked = new Map<string, string>()
  for (const s of listed.data.flatMap((entry) => entry.skills))
    if (s.enabled && words.has(s.name) && !picked.has(s.name)) picked.set(s.name, s.path)
  return [...picked].map(([name, path]) => ({ type: 'skill', name, path }))
}
