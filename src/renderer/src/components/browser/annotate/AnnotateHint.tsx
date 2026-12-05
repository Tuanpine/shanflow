// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function AnnotateHint({ spacing, identity }: { spacing: boolean; identity: boolean }): React.JSX.Element {
  if (spacing)
    return (
      <div className="an-hint">
        Using the page · release <kbd>Space</kbd> to mark
      </div>
    )
  return (
    <div className="an-hint">
      {identity ? 'Click an element or drag an area' : 'Drag over what you mean'} · <kbd>Space</kbd> uses the page
    </div>
  )
}
