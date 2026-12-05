// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Trash2 } from '../icons'

export function RowTrash({ title, onRemove }: { title: string; onRemove: () => void }): React.JSX.Element {
  return (
    <button
      className="row-trash"
      data-tip={title}
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation()
        onRemove()
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Trash2 />
    </button>
  )
}
