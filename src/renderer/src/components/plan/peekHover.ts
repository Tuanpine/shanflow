// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const PEEK_GRACE_MS = 200

export interface HoverFuse {
  enter(): void
  leave(): void
  cancel(): void
}

export function hoverFuse(apply: (open: boolean) => void, openMs: number): HoverFuse {
  let fuse: ReturnType<typeof setTimeout> | null = null
  const cancel = (): void => {
    if (fuse) clearTimeout(fuse)
    fuse = null
  }
  const arm = (open: boolean, delayMs: number): void => {
    cancel()
    fuse = setTimeout(() => {
      fuse = null
      apply(open)
    }, delayMs)
  }
  return { enter: () => arm(true, openMs), leave: () => arm(false, PEEK_GRACE_MS), cancel }
}
