// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Aside } from '../../store/types'
import { asideName } from './asideFormat'

export function AsideName({ aside }: { aside: Aside }) {
  const { lead, text } = asideName(aside)
  if (!lead) return text
  return (
    <>
      <span className="k">{lead}</span> {text}
    </>
  )
}
