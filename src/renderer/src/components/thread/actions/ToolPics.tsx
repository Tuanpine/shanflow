// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext, useState } from 'react'
import type { ActionCard } from '@shared/protocol'
import { useStore, type GlancePic, type ThreadItem } from '../../../store'
import { leafName } from '../../lib/uniqueSuffix'
import { target } from '../../lib/actionVerb'
import { subAgentParentId, type ActionItem } from '../units'

export interface ToolPic extends GlancePic {
  key: string
}

const STACK_MAX = 3

function picLabel(card: ActionCard): string {
  if (card.kind === 'read' && card.subtitle) return leafName(card.subtitle)
  return `Screenshot · ${target(card) || card.name}`
}

export function cardPics(item: ActionItem): ToolPic[] {
  const { card } = item
  if (card.status !== 'done' || card.tool === 'ImageGeneration' || !card.images) return []
  const label = picLabel(card)
  return card.images.map((src, i) => ({ key: `${item.id}:${i}`, src, label }))
}

export function picsOf(items: ThreadItem[]): ToolPic[] {
  return items.flatMap((it) => (it.role === 'action' && !subAgentParentId(it) ? cardPics(it) : []))
}

export function useTurnPics(items: ThreadItem[]): ToolPic[] {
  const pics = picsOf(items)
  const [held, setHeld] = useState(pics)
  const same =
    held.length === pics.length &&
    held.every((p, i) => p.key === pics[i]!.key && p.src === pics[i]!.src && p.label === pics[i]!.label)
  if (!same) setHeld(pics)
  return same ? held : pics
}

export const TurnPicsContext = createContext<ToolPic[]>([])

export function ToolPics({ pics }: { pics: ToolPic[] }) {
  const turn = useContext(TurnPicsContext)
  const glancePics = useStore((s) => s.glancePics)
  if (pics.length === 0) return null
  const walk = turn.some((p) => p.key === pics[0]!.key) ? turn : pics
  const stack = pics.length > 1
  return (
    <span className={`tool-pics${stack ? ' stack' : ''}`} onClick={(e) => e.stopPropagation()}>
      {pics.slice(0, STACK_MAX).map((p) => (
        <button
          key={p.key}
          type="button"
          className="tool-pic"
          data-tip={p.label}
          aria-label={p.label}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            glancePics(
              walk.map(({ src, label }) => ({ src, label })),
              walk.findIndex((w) => w.key === p.key)
            )
          }
        >
          <img src={p.src} alt="" draggable={false} />
        </button>
      ))}
      {pics.length > STACK_MAX && <span className="tool-pics-more">+{pics.length - STACK_MAX}</span>}
    </span>
  )
}
