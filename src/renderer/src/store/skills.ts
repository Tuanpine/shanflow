// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { OptionOverrides, OptionPatch, PaletteItem, PluginRoster, SkillUse } from '@shared/protocol'
import { relTime } from '../components/lib/rel-time'
import type { SkillInfo } from './types'

export function skillsOf(overrides: OptionOverrides | undefined): string[] | undefined {
  return overrides?.skills
}

export function skillsPatch(v: string[] | null): OptionPatch {
  return { skills: v }
}

export type SkillTierState = 'inherit' | 'none' | 'pick'
export function tierState(v: string[] | undefined): SkillTierState {
  return v === undefined ? 'inherit' : v.length === 0 ? 'none' : 'pick'
}

export function fromPalette(items: PaletteItem[]): SkillInfo[] {
  return items
    .filter((i) => i.kind === 'skill' && (i.source === 'project' || i.source === 'user'))
    .map((i) => ({
      name: i.name,
      scope: i.source as SkillInfo['scope'],
      ...(i.description ? { description: i.description } : {})
    }))
}

export function pluginSkills(roster: PluginRoster | undefined): SkillInfo[] {
  const on = (roster?.marketplaces ?? []).flatMap((m) => m.plugins).filter((p) => p.enabled)
  return on
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((p) =>
      p.parts
        .filter((x) => x.kind === 'skills')
        .map((x) => ({ name: `${p.name}:${x.name}`, scope: 'plugin' as const, plugin: p.name, ...(x.description ? { description: x.description } : {}) }))
    )
}

function activeSet(v: string[] | undefined, inherit: Set<string>, all: string[]): Set<string> {
  if (v === undefined) return inherit
  const discovered = new Set(all)
  return new Set(v.filter((n) => discovered.has(n)))
}

export function projectSkillSet(
  projectOverrides: OptionOverrides | undefined,
  all: string[]
): Set<string> {
  return activeSet(skillsOf(projectOverrides), new Set(all), all)
}

export function effectiveSkills(
  sessionOptions: OptionOverrides | undefined,
  projectOverrides: OptionOverrides | undefined,
  all: string[]
): Set<string> {
  return activeSet(skillsOf(sessionOptions), projectSkillSet(projectOverrides, all), all)
}

export function seedFrom(above: Set<string>, all: string[]): string[] {
  return above.size ? [...above] : [...all]
}

export function skillUse(usage: Record<string, SkillUse>, name: string): SkillUse | undefined {
  return usage[name] ?? usage[name.slice(name.lastIndexOf(':') + 1)]
}

export function doctorLine(use: SkillUse | undefined, tokens: number | undefined, now = Date.now()): string {
  const ago = use && relTime(use.lastUsedAt, now)
  const runs = use?.usageCount ? `${use.usageCount} ${use.usageCount === 1 ? 'use' : 'uses'}, last ${ago === 'now' ? 'just now' : `${ago} ago`}` : 'never used'
  return tokens === undefined ? runs : `${runs} · ~${tokens} tokens a turn`
}
