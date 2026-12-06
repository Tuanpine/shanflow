// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { statSync } from 'node:fs'
import { posix, win32 } from 'node:path'

export type AgySource = 'setting' | 'env' | 'path' | 'usual'

export type AgyLocation = { kind: 'found'; path: string; source: AgySource } | { kind: 'missing'; reason: string }

export interface LocateInput {
  setting: string | undefined
  env: NodeJS.ProcessEnv
  devOverrides: boolean
  platform: NodeJS.Platform
  home: string
}

export type FileExists = (path: string) => boolean

export const isFile: FileExists = (path) => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

const nonEmpty = (v: string | undefined): string | undefined => (v?.trim() ? v : undefined)

export function locateAgy(input: LocateInput, exists: FileExists = isFile): AgyLocation {
  const named = nonEmpty(input.setting)
  if (named) return explicit(named, 'setting', exists)
  const override = input.devOverrides ? nonEmpty(input.env.CCUI_AGY_BIN) : undefined
  if (override) return explicit(override, 'env', exists)
  const onPath = findOnPath(exeName(input.platform), input, exists)
  if (onPath) return { kind: 'found', path: onPath, source: 'path' }
  const usual = usualDirs(input).map((dir) => pathApi(input.platform).join(dir, exeName(input.platform))).find(exists)
  return usual ? { kind: 'found', path: usual, source: 'usual' } : { kind: 'missing', reason: 'agy is not installed' }
}

export function resolveOnPath(command: string, input: Omit<LocateInput, 'setting' | 'devOverrides'>, exists: FileExists = isFile): string {
  const api = pathApi(input.platform)
  if (api.isAbsolute(command)) return command
  const name = input.platform === 'win32' && !/\.\w+$/.test(command) ? `${command}.exe` : command
  return findOnPath(name, input, exists) ?? command
}

function explicit(path: string, source: 'setting' | 'env', exists: FileExists): AgyLocation {
  return exists(path) ? { kind: 'found', path, source } : { kind: 'missing', reason: `${path} does not exist` }
}

function findOnPath(name: string, input: Pick<LocateInput, 'env' | 'platform'>, exists: FileExists): string | undefined {
  const api = pathApi(input.platform)
  const dirs = (input.env.PATH ?? '').split(api.delimiter).filter(Boolean)
  return dirs.map((dir) => api.join(dir, name)).find(exists)
}

function usualDirs({ platform, env, home }: LocateInput): string[] {
  const api = pathApi(platform)
  if (platform === 'win32') {
    const local = nonEmpty(env.LOCALAPPDATA) ?? api.join(home, 'AppData', 'Local')
    return [api.join(local, 'agy', 'bin'), api.join(home, '.local', 'bin')]
  }
  return [api.join(home, '.local', 'bin'), api.join(home, 'bin'), '/opt/homebrew/bin', '/usr/local/bin']
}

const exeName = (platform: NodeJS.Platform): string => (platform === 'win32' ? 'agy.exe' : 'agy')
const pathApi = (platform: NodeJS.Platform): typeof posix => (platform === 'win32' ? win32 : posix)
