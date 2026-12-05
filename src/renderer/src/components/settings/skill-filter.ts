// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SkillInfo } from '../../store/types'

export function matchingSkills(list: SkillInfo[], heading: string, query: string): SkillInfo[] {
  const q = query.trim().toLowerCase()
  if (!q || heading.toLowerCase().includes(q)) return list
  return list.filter((s) => s.name.toLowerCase().includes(q) || !!s.description?.toLowerCase().includes(q))
}
