// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { IsoMark } from '../icons'
import { TagGlyph } from '../sidebar/menu-glyphs'

export function PlaceLabel({ projectId }: { projectId: string }) {
  const place = useStore((s) => (s.newPlace?.projectId === projectId ? s.newPlace : null))
  const worktree = useStore((s) =>
    place?.kind === 'worktree' ? s.worktrees[projectId]?.find((w) => w.path === place.path) : undefined
  )
  const group = useStore((s) => (place?.kind === 'group' ? s.groups.find((g) => g.id === place.groupId) : undefined))
  if (worktree) {
    return (
      <span className="ns-place" data-tip={`Branch ${worktree.branch}`}>
        <IsoMark />
        <span className="ns-place-name">{worktree.name}</span>
      </span>
    )
  }
  if (!group) return null
  return (
    <span className="ns-place">
      <TagGlyph />
      <span className="ns-place-name">{group.name}</span>
    </span>
  )
}
