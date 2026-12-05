// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { homedir } from 'os'
import { shell } from 'electron'
import { join } from 'path'
import { underAllowedRoot } from '../../allowed-root'
import type { ElicitationAnswer, EngineScope, InstructionFileKey, McpConfigScope, McpRosterRead, SandboxEdit } from '@shared/protocol'
import { mcpCatalog } from '../../project/mcp-catalog'
import type { HandlerContext, HandlersFor } from '../handler-context'

const CODEX_HOME = join(homedir(), '.codex')
const CODEX_AGENTS_MD = join(CODEX_HOME, 'AGENTS.md')

export function projectConfigHandlers(
  ctx: HandlerContext
): HandlersFor<
  | 'saveDynamicWorkflows'
  | 'getClaudeMd'
  | 'saveClaudeMd'
  | 'getMemoryInfo'
  | 'listPermissionRules'
  | 'getSandboxSettings'
  | 'setSandboxSettings'
  | 'removePermissionRule'
  | 'getProjectAutomation'
  | 'scaffoldConfigEntry'
  | 'openConfigFile'
  | 'createInstructionFile'
  | 'openCodexConfig'
  | 'codexMcpRoster'
  | 'getProjectVcs'
  | 'listMcpServers'
  | 'setSessionMcpDisabled'
  | 'setProjectMcpServerEnabled'
  | 'listMcpServerConfigs'
  | 'saveMcpServer'
  | 'removeMcpServer'
  | 'setMcpServerApproval'
  | 'mcpMoveNotice'
  | 'dismissMcpMoveNotice'
  | 'listMcpCatalog'
  | 'mcpRoster'
  | 'mcpStatus'
  | 'reconnectMcpServer'
  | 'signInMcpServer'
  | 'signOutMcpServer'
  | 'reconnectProjectMcpServer'
  | 'answerElicitation'
  | 'predictColdWrite'
  | 'testMcpServer'
  | 'mcpProbe'
> {
  return {
    saveDynamicWorkflows: (projectId: string, value: 'on' | 'off' | null) => {
      ctx.settingsStore.saveDynamicWorkflows(projectId, value)
    },
    getClaudeMd: (projectId: string) => ctx.manager.projectAdmin.getClaudeMd(projectId),
    saveClaudeMd: (projectId: string, content: string) => ctx.manager.projectAdmin.saveClaudeMd(projectId, content),
    getMemoryInfo: (projectId: string) => ctx.manager.projectAdmin.getMemoryInfo(projectId),
    listPermissionRules: (projectId: string) => ctx.manager.projectAdmin.listPermissionRules(projectId),
    getSandboxSettings: (projectId: string) => ctx.manager.projectAdmin.getSandboxSettings(projectId),
    setSandboxSettings: (projectId: string, edit: SandboxEdit) => ctx.manager.projectAdmin.setSandboxSettings(projectId, edit),
    removePermissionRule: (projectId: string, toolName: string) =>
      ctx.manager.projectAdmin.removePermissionRule(projectId, toolName),
    getProjectAutomation: (projectId: string) => ctx.manager.projectAdmin.getProjectAutomation(projectId),
    scaffoldConfigEntry: (projectId: string, kind: 'command' | 'agent') =>
      ctx.manager.projectAdmin.scaffoldConfigEntry(projectId, kind),
    openConfigFile: async (projectId: string, path: string) => {
      const project = ctx.projectStore.getProject(projectId)
      if (!project) return
      if (!underAllowedRoot(path, [project.path, join(homedir(), '.claude'), CODEX_AGENTS_MD])) return
      await shell.openPath(path)
    },
    createInstructionFile: (projectId: string, file: InstructionFileKey) =>
      ctx.manager.projectAdmin.createInstructionFile(projectId, file),
    openCodexConfig: async () => {
      if (await shell.openPath(join(CODEX_HOME, 'config.toml'))) await shell.openPath(CODEX_HOME)
    },
    codexMcpRoster: (projectId: string) => ctx.manager.mcp.codexRoster(projectId),
    getProjectVcs: (projectId: string) => ctx.manager.projectAdmin.getProjectVcs(projectId),
    listMcpServers: (projectId: string) => ctx.manager.mcp.listMcpServers(projectId),
    setSessionMcpDisabled: (sessionId: string, disabled: string[]) =>
      ctx.manager.mcp.setSessionMcpDisabled(sessionId, disabled),
    setProjectMcpServerEnabled: (projectId: string, name: string, enabled: boolean, scope?: EngineScope) =>
      ctx.manager.mcp.setProjectMcpServerEnabled(projectId, name, enabled, scope),
    listMcpServerConfigs: (projectId: string) => ctx.manager.mcp.listMcpServerConfigs(projectId),
    saveMcpServer: (projectId: string, scope: McpConfigScope, name: string, config) =>
      ctx.manager.mcp.saveMcpServer(projectId, scope, name, config),
    removeMcpServer: (projectId: string, scope: McpConfigScope, name: string) =>
      ctx.manager.mcp.removeMcpServer(projectId, scope, name),
    setMcpServerApproval: (projectId: string, name: string, approved: boolean) =>
      ctx.manager.mcp.setMcpServerApproval(projectId, name, approved),
    mcpMoveNotice: async (projectId: string) => ctx.manager.mcp.mcpMoveNotice(projectId),
    dismissMcpMoveNotice: async (projectId: string) => ctx.manager.mcp.dismissMcpMoveNotice(projectId),
    listMcpCatalog: (query?: string) => mcpCatalog(query),
    mcpRoster: (projectId: string, scope?: EngineScope, read?: McpRosterRead) => ctx.manager.mcp.roster(projectId, scope, read),
    mcpStatus: (sessionId: string) => ctx.manager.mcp.mcpStatus(sessionId),
    reconnectMcpServer: (sessionId: string, name: string) => ctx.manager.mcp.reconnectMcpServer(sessionId, name),
    signInMcpServer: (projectId: string, name: string, scope?: EngineScope) =>
      ctx.manager.mcp.signInMcpServer(projectId, name, scope),
    signOutMcpServer: (projectId: string, name: string) => ctx.manager.mcp.signOutMcpServer(projectId, name),
    reconnectProjectMcpServer: (projectId: string, name: string) =>
      ctx.manager.mcp.reconnectProjectMcpServer(projectId, name),
    answerElicitation: (requestId: string, answer: ElicitationAnswer) => ctx.manager.gates.answerElicitation(requestId, answer),
    predictColdWrite: (sessionId: string) => ctx.manager.engine.coldWriteRisk(sessionId),
    testMcpServer: (projectId: string, scope: McpConfigScope, name: string) =>
      ctx.manager.mcp.testMcpServer(projectId, scope, name),
    mcpProbe: (projectId: string) => ctx.manager.mcp.mcpProbe(projectId)
  }
}
