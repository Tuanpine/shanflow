// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function updateHandlers(ctx: HandlerContext): HandlersFor<'getAvailableUpdate'> {
  return { getAvailableUpdate: () => ctx.updates.current() }
}
