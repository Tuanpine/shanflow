// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { homedir } from 'os'
import { dirname, isAbsolute, relative, resolve, sep } from 'path'

const escapes = (rel: string): boolean => rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)

export function pathInProject(cwd: string, path: string): string {
  if (!cwd) return path
  const abs = resolve(cwd, path)
  const rel = relative(cwd, abs)
  return escapes(rel) ? abs : rel
}

export function outsideFolder(path: string): string {
  const dir = dirname(path)
  const rel = relative(homedir(), dir)
  return (escapes(rel) ? dir : rel ? `~${sep}${rel}` : '~').split(sep).join('/')
}
