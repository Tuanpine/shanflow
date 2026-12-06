// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ClaudeMd } from './cost'
import type { Project } from './domain'

export interface PermissionRuleInfo {
  toolName: string
  decision: 'allow' | 'deny'
  savedFrom?: string
  savedAt?: number
}

export interface ProjectHookInfo {
  event: string
  matcher: string
  command: string
  source: string
}

export interface ProjectConfigEntry {
  kind: 'command' | 'agent'
  name: string
  description: string
  path: string
  relPath: string
}

export interface ProjectAutomation {
  hooks: ProjectHookInfo[]
  commands: ProjectConfigEntry[]
  agents: ProjectConfigEntry[]
}

export interface MemoryFileInfo {
  label: string
  path: string
  exists: boolean
  bytes: number
  modifiedAt: number
}

export interface MemoryInfo {
  project: MemoryFileInfo
  global: MemoryFileInfo
  codexProject: MemoryFileInfo
  codexGlobal: MemoryFileInfo
  agyProject?: MemoryFileInfo
}

export type InstructionFileKey = keyof MemoryInfo

export interface ProjectVcs {
  git: boolean
  branch: string | null
  origin: string | null
  originUrl: string | null
}

export interface ProjectApi {
  listProjects(): Promise<Project[]>
  addProject(path?: string): Promise<Project | null>
  ensurePlayground(): Promise<Project>
  isFolderEmpty(path: string): Promise<boolean>
  renameProject(projectId: string, name: string): Promise<void>
  removeProject(projectId: string): Promise<void>
}

export type SandboxMode = 'disabled' | 'regular' | 'auto-allow'

export interface SandboxState {
  mode: SandboxMode
  fallback: boolean
  excluded: string[]
  locked: boolean
}

export interface SandboxEdit {
  mode?: SandboxMode
  fallback?: boolean
  exclude?: string
}

export interface ProjectConfigApi {
  getClaudeMd(projectId: string): Promise<ClaudeMd>
  saveClaudeMd(projectId: string, content: string): Promise<void>
  getMemoryInfo(projectId: string): Promise<MemoryInfo>
  listPermissionRules(projectId: string): Promise<PermissionRuleInfo[]>
  removePermissionRule(projectId: string, toolName: string): Promise<PermissionRuleInfo[]>
  getProjectAutomation(projectId: string): Promise<ProjectAutomation>
  scaffoldConfigEntry(projectId: string, kind: 'command' | 'agent'): Promise<string>
  openConfigFile(projectId: string, path: string): Promise<void>
  createInstructionFile(projectId: string, file: InstructionFileKey): Promise<string>
  openCodexConfig(): Promise<void>
  getProjectVcs(projectId: string): Promise<ProjectVcs>
  getSandboxSettings(projectId: string): Promise<SandboxState>
  setSandboxSettings(projectId: string, edit: SandboxEdit): Promise<SandboxState>
}
