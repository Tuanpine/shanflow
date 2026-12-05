// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { constants, existsSync, type Dirent } from 'fs'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import type { MessageRecord } from './chat-store'
import { logger } from '../platform/logger'

const clog = logger('chat-store')

const MARKER = '.legacy-imported'
const DUAL_WRITE_SKEW_MS = 1000

export async function importLegacyChats(root: string, projectPaths: string[]): Promise<void> {
  const marker = join(root, MARKER)
  if (existsSync(marker)) return
  let clean = true
  for (const projectPath of new Set(projectPaths)) {
    const legacy = join(projectPath, '.cccoffee', 'chat')
    for (const pair of (await entries(legacy)).filter((e) => e.isDirectory())) {
      try {
        await importPair(join(legacy, pair.name), join(root, pair.name))
      } catch (err) {
        clean = false
        clog.warn('legacy chat import failed:', err, pair.name)
      }
    }
  }
  if (!clean) return
  try {
    await mkdir(root, { recursive: true })
    await writeFile(marker, new Date().toISOString())
  } catch (err) {
    clog.warn('legacy chat import marker not written — the next boot re-runs the pass:', err)
  }
}

async function importPair(from: string, to: string): Promise<void> {
  const kept = (await readRecords(to)).map((e) => e.record)
  await mkdir(to, { recursive: true })
  for (const { file, record } of await readRecords(from)) {
    if (kept.some((k) => sameMessage(k, record))) continue
    await copyFile(join(from, file), join(to, freeName(to, file)), constants.COPYFILE_EXCL)
    kept.push(record)
  }
}

async function readRecords(dir: string): Promise<{ file: string; record: MessageRecord }[]> {
  const records: { file: string; record: MessageRecord }[] = []
  for (const e of await entries(dir)) {
    if (!e.isFile() || !e.name.endsWith('.json')) continue
    const record = await readFile(join(dir, e.name), 'utf8')
      .then((s) => JSON.parse(s) as MessageRecord)
      .catch(() => null)
    if (record) records.push({ file: e.name, record })
  }
  return records
}

const entries = (dir: string): Promise<Dirent[]> => readdir(dir, { withFileTypes: true }).catch(() => [])

function freeName(dir: string, file: string): string {
  let ts = parseInt(file, 10)
  while (existsSync(join(dir, `${ts}.json`))) ts += 1
  return `${ts}.json`
}

const sameMessage = (a: MessageRecord, b: MessageRecord): boolean =>
  a.from === b.from &&
  a.to === b.to &&
  a.text === b.text &&
  a.title === b.title &&
  Math.abs(Date.parse(a.at) - Date.parse(b.at)) <= DUAL_WRITE_SKEW_MS
