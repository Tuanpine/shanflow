// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Persistence } from './store'

export interface PermissionPolicy {
  projectPath: string
  toolName: string
  decision: 'allow' | 'deny'
  savedFrom?: string | undefined
  savedAt?: number | undefined
}

export class PoliciesStore {
  constructor(private readonly persist: Persistence) {}

  private get data(): Persistence['data'] {
    return this.persist.data
  }

  findPolicy(projectPath: string, toolName: string): PermissionPolicy | undefined {
    return this.data.permissionPolicies.find(
      (p) => p.projectPath === projectPath && p.toolName === toolName
    )
  }

  savePolicy(policy: PermissionPolicy): void {
    const i = this.data.permissionPolicies.findIndex(
      (p) => p.projectPath === policy.projectPath && p.toolName === policy.toolName
    )
    if (i >= 0) this.data.permissionPolicies[i] = policy
    else this.data.permissionPolicies.push(policy)
    this.persist.flush()
  }

  listPolicies(projectPath: string): PermissionPolicy[] {
    return this.data.permissionPolicies.filter((p) => p.projectPath === projectPath)
  }

  removePolicy(projectPath: string, toolName: string): void {
    const i = this.data.permissionPolicies.findIndex(
      (p) => p.projectPath === projectPath && p.toolName === toolName
    )
    if (i < 0) return
    this.data.permissionPolicies.splice(i, 1)
    this.persist.flush()
  }
}
