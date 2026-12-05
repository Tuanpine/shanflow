// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { markRendererReady } from '../../windows/main-window'
import type { HandlerContext, HandlersFor } from '../handler-context'

export function lifecycleHandlers(_ctx: HandlerContext): HandlersFor<'rendererReady'> {
  return {
    rendererReady: () => markRendererReady()
  }
}
