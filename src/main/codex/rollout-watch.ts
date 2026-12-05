// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, mkdirSync, watch, type FSWatcher } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { logger } from '../platform/logger'

const log = logger('codex-rollouts')

const ROLLOUT = /^rollout-.+-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/
const HEAD_BYTES = 64 * 1024

export const codexSessionsDir = (): string => join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions')

export function rolloutThreadId(file: string): string | undefined {
  return ROLLOUT.exec(basename(file))?.[1]
}

export async function rolloutCwd(file: string): Promise<string | undefined> {
  const fd = await open(file, 'r').catch(() => undefined)
  if (!fd) return undefined
  try {
    const { buffer, bytesRead } = await fd.read(Buffer.alloc(HEAD_BYTES), 0, HEAD_BYTES, 0)
    const first = buffer.toString('utf8', 0, bytesRead).split('\n', 1)[0] ?? ''
    const cwd = /"cwd":("(?:[^"\\]|\\.)*")/.exec(first)?.[1]
    return cwd === undefined ? undefined : await realpath(JSON.parse(cwd) as string).catch(() => JSON.parse(cwd) as string)
  } finally {
    await fd.close()
  }
}

export function watchRollouts(root: string, onThread: (threadId: string, cwd: string) => void): () => void {
  if (!existsSync(dirname(root))) return () => {}
  const cwds = new Map<string, string>()
  let watcher: FSWatcher
  try {
    mkdirSync(root, { recursive: true })
    watcher = watch(root, { recursive: true }, (_evt, name) => {
      const threadId = name ? rolloutThreadId(name.toString()) : undefined
      if (!threadId) return
      const known = cwds.get(threadId)
      if (known !== undefined) return onThread(threadId, known)
      void rolloutCwd(join(root, name!.toString())).then((cwd) => {
        if (cwd === undefined) return
        cwds.set(threadId, cwd)
        onThread(threadId, cwd)
      })
    })
  } catch (e) {
    log.warn(`rollout watch failed: ${e instanceof Error ? e.message : e}`)
    return () => {}
  }
  return () => watcher.close()
}
