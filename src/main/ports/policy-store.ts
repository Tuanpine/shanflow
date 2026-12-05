// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionPolicy } from '../store/policies'

export interface PolicyStore {
  findPolicy(projectPath: string, toolName: string): PermissionPolicy | undefined
  savePolicy(policy: PermissionPolicy): void
  listPolicies(projectPath: string): PermissionPolicy[]
  removePolicy(projectPath: string, toolName: string): void
}
