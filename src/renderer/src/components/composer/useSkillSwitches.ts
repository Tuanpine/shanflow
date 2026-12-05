// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { EngineSkill } from '@shared/protocol'
import { trace } from '../lib/trace'

const log = trace('composer')

export function useSkillSwitches(
  key: string | undefined,
  open: boolean,
  read: () => Promise<EngineSkill[] | null>,
  write: (path: string, on: boolean) => Promise<void>
) {
  const [skills, setSkills] = useState<EngineSkill[] | null>(null)
  const [flipped, setFlipped] = useState<Record<string, boolean>>({})
  const [unsaved, setUnsaved] = useState<string | null>(null)

  useEffect(() => {
    setSkills(null)
    setFlipped({})
    setUnsaved(null)
  }, [key])

  useEffect(() => {
    if (!open || !key) return
    let stale = false
    read().then(
      (list) => {
        if (stale) return
        setSkills(list ?? [])
        setFlipped({})
      },
      (err: unknown) => log.warn('engine-skills-failed', { key, err: String(err) })
    )
    return () => {
      stale = true
    }
  }, [open, key])

  const isOn = (skill: EngineSkill): boolean => flipped[skill.path] ?? skill.enabled

  const toggle = (skill: EngineSkill): void => {
    if (!key) return
    const next = !isOn(skill)
    log('skill-toggle', { name: skill.name, enabled: next, key })
    setUnsaved(null)
    setFlipped((prev) => ({ ...prev, [skill.path]: next }))
    write(skill.path, next).catch((err: unknown) => {
      log.error('skill-toggle-failed', { name: skill.name, err: String(err) })
      setFlipped((prev) => {
        const rest = { ...prev }
        delete rest[skill.path]
        return rest
      })
      setUnsaved(skill.path)
    })
  }

  return { skills, isOn, toggle, unsaved, on: (skills ?? []).filter(isOn).length }
}

export type SkillSwitches = ReturnType<typeof useSkillSwitches>
