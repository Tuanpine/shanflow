// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function groupHandlers(
  ctx: HandlerContext
): HandlersFor<
  'listGroups' | 'createGroup' | 'renameGroup' | 'removeGroup' | 'assignSessionToGroup' | 'saveGroupOrder'
> {
  return {
    listGroups: () => ctx.groupStore.listGroups(),
    createGroup: (projectId: string, name: string) => ctx.groupStore.createGroup(projectId, name),
    renameGroup: (groupId: string, name: string) => ctx.groupStore.renameGroup(groupId, name),
    removeGroup: (groupId: string) => ctx.groupStore.removeGroup(groupId),
    assignSessionToGroup: (sessionId: string, groupId: string | null) =>
      ctx.groupStore.assignSessionToGroup(sessionId, groupId),
    saveGroupOrder: (projectId: string, orderedIds: string[]) => {
      ctx.groupStore.saveGroupOrder(projectId, orderedIds)
    }
  }
}
