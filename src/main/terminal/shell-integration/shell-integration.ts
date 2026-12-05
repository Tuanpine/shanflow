// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { dirname, join } from 'path'
import { atomicWriteSync } from '../../platform/atomic-write'
import { logger } from '../../platform/logger'
import { SCRIPT_FILES, integratedLaunch, integratedShell, type ShellLaunch } from './launch'

const slog = logger('terminal/shell-integration')

export function writeScripts(dir: string): void {
  for (const { path, text } of SCRIPT_FILES) {
    const target = join(dir, path)
    if (existsSync(target) && readFileSync(target, 'utf8') === text) continue
    mkdirSync(dirname(target), { recursive: true })
    atomicWriteSync(target, text)
  }
}

export class ShellIntegration {
  public constructor(
    private readonly dir: string,
    private readonly write: (dir: string) => void = writeScripts
  ) {}

  public launch(plain: ShellLaunch): ShellLaunch {
    const shell = integratedShell(plain.file)
    if (shell === undefined || (shell !== 'powershell' && !this.scriptsInPlace())) return plain
    return integratedLaunch(plain, this.dir)
  }

  private scriptsInPlace(): boolean {
    try {
      this.write(this.dir)
      return true
    } catch (e) {
      slog.warn(`shell integration scripts not written, shell starts plain: ${e instanceof Error ? e.message : e}`)
      return false
    }
  }
}
