// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'
import { openTaskInWindow, seedTasksWindow } from '../../windows/tasks-window'

export function tasksWindowHandlers(ctx: HandlerContext): HandlersFor<'openTaskInWindow' | 'seedTasksWindow'> {
  return {
    openTaskInWindow: (sessionId, taskId) => openTaskInWindow(ctx.toolWindows, sessionId, taskId),
    seedTasksWindow: (sessionId, seed) => seedTasksWindow(ctx.toolWindows, sessionId, seed)
  }
}
