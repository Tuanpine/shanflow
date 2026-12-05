// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.

import type { PageMark } from '@shared/protocol'

export type { MarkShot, PageMark } from '@shared/protocol'

const NO_ROLE = new Set(['', 'generic', 'none'])

export function markLabel(m: Pick<PageMark, 'kind' | 'element'>): string {
  if (m.kind === 'area') return 'Area'
  if (m.kind === 'point' || !m.element) return 'Point'
  const what = NO_ROLE.has(m.element.role) ? m.element.tag : m.element.role
  return m.element.name ? `${what} "${m.element.name}"` : what
}
