// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readFile } from 'fs/promises'
import { join } from 'path'
import type { BashRules } from '../../ports'

type Rules = { allow: string[]; deny: string[]; ask: string[] }

const NONE: Rules = { allow: [], deny: [], ask: [] }

const isBashRule = (rule: unknown): rule is string => typeof rule === 'string' && /^Bash(\(|$)/.test(rule.trim())

function bashRulesOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isBashRule) : []
}

async function readRules(file: string): Promise<Rules> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
    const permissions = typeof parsed === 'object' && parsed !== null ? (parsed as { permissions?: unknown }).permissions : undefined
    const p = typeof permissions === 'object' && permissions !== null ? (permissions as Partial<Record<keyof Rules, unknown>>) : {}
    return { allow: bashRulesOf(p.allow), deny: bashRulesOf(p.deny), ask: bashRulesOf(p.ask) }
  } catch {
    return NONE
  }
}

export class SettingsBashRules implements BashRules {
  public constructor(private readonly userDir: string) {}

  public async forProject(projectPath: string): Promise<Rules> {
    const files = [
      join(this.userDir, 'settings.json'),
      join(projectPath, '.claude', 'settings.json'),
      join(projectPath, '.claude', 'settings.local.json')
    ]
    const all = await Promise.all(files.map(readRules))
    return { allow: all.flatMap((r) => r.allow), deny: all.flatMap((r) => r.deny), ask: all.flatMap((r) => r.ask) }
  }
}
