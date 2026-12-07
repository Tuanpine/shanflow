// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  closeSync,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeSync
} from 'fs'
import { dirname } from 'path'

export function atomicWriteSync(path: string, data: string | Buffer): void {
  const tmp = `${path}.tmp`
  rmSync(tmp, { force: true })
  const fd = openSync(tmp, 'wx')
  try {
    if (typeof data === 'string') writeSync(fd, data, null, 'utf8')
    else writeSync(fd, data)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameSync(tmp, path)
  fsyncDirBestEffort(dirname(path))
}

function fsyncDirBestEffort(dir: string): void {
  let fd: number | undefined
  try {
    fd = openSync(dir, 'r')
    fsyncSync(fd)
  } catch {
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
}

export type LoadedFile<T> = { present: true; value: T } | { present: false }

export function loadJsonFileSync<T>(path: string): LoadedFile<T> {
  if (!existsSync(path)) return { present: false }
  const raw = readFileSync(path, 'utf8')
  try {
    return { present: true, value: JSON.parse(raw) as T }
  } catch {
    renameSync(path, `${path}.corrupt-${Date.now()}`)
    return { present: false }
  }
}
