// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function onEveryEsc(run: () => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') run()
  }
  window.addEventListener('keydown', onKey, true)
  return () => window.removeEventListener('keydown', onKey, true)
}
