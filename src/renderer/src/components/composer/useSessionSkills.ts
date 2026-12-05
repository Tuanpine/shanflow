// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../../store'
import type { SkillInfo } from '../../store/types'
import { sessionEngine } from '@shared/codex'
import { effectiveSkills, pluginSkills, skillsOf, skillsPatch } from '../../store/skills'
import { rosterOf } from '../../store/slices/plugins'
import { usePluginRead } from '../plugins/usePluginRoster'

export function useSessionSkills(
  open: boolean,
  newProjectId?: string
): {
  activeId: string | null
  atStart: boolean
  skills: SkillInfo[] | undefined
  eff: Set<string>
  active: number
  total: number
  narrowed: boolean
  hasOverride: boolean
  toggle(name: string): void
  reset(): void
} {
  const activeId = useStore((s) => s.activeId)
  const projectId = useStore((s) => newProjectId ?? s.sessions.find((x) => x.id === s.activeId)?.projectId)
  const options = useStore((s) => s.sessions.find((x) => x.id === s.activeId)?.options)
  const newSkills = useStore((s) => (s.newCaps?.projectId === newProjectId ? s.newCaps?.skills : undefined))
  const settings = useStore((s) => s.projects.find((p) => p.id === projectId)?.settings)
  const onDisk = useStore((s) => (projectId ? s.skills[projectId] : undefined))
  const claude = useStore((s) => {
    const session = s.sessions.find((x) => x.id === s.activeId)
    return !!newProjectId || (!!session && sessionEngine(session) === 'claude')
  })
  const loadSkills = useStore((s) => s.loadSkills)
  const setSessionOption = useStore((s) => s.setSessionOption)
  const setNewCaps = useStore((s) => s.setNewCaps)
  const plugins = rosterOf(usePluginRead(claude ? 'claude' : undefined, projectId, open))
  const skills = onDisk && [...onDisk, ...pluginSkills(plugins)]

  useEffect(() => {
    if (projectId && !onDisk) loadSkills(projectId)
  }, [projectId, onDisk, loadSkills])

  const own = newProjectId ? (newSkills ? { skills: newSkills } : undefined) : options
  const all = (skills ?? []).map((s) => s.name)
  const sessValue = skillsOf(own)
  const eff = effectiveSkills(own, settings, all)
  const total = all.length
  const active = eff.size
  const narrowed = active < total
  const hasOverride = sessValue !== undefined

  const write = (next: string[] | null): void => {
    if (newProjectId) setNewCaps(newProjectId, { skills: next ?? undefined })
    else if (activeId) setSessionOption(activeId, skillsPatch(next))
  }
  const toggle = (name: string): void => {
    const base = sessValue ?? [...eff]
    write(base.includes(name) ? base.filter((n) => n !== name) : [...base, name])
  }

  return { activeId, atStart: !!newProjectId, skills, eff, active, total, narrowed, hasOverride, toggle, reset: () => write(null) }
}

export type SessionSkills = ReturnType<typeof useSessionSkills>
