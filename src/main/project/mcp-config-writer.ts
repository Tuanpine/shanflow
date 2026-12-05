// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpConfigScope, McpServerConfig } from '@shared/protocol'

type CliScope = Exclude<McpConfigScope, 'project'>

export type McpCli = (projectPath: string, args: string[]) => Promise<void>

export interface McpConfigFiles {
  saveProject(projectPath: string, name: string, config: McpServerConfig): void
  removeProject(projectPath: string, name: string): void
  stored(projectPath: string, scope: CliScope, name: string): unknown
  fileEntry(config: McpServerConfig, previous?: unknown): Record<string, unknown>
}

export class McpConfigWriter {
  public constructor(
    private readonly cli: McpCli,
    private readonly files: McpConfigFiles
  ) {}

  public async save(projectPath: string, scope: McpConfigScope, name: string, config: McpServerConfig): Promise<void> {
    if (scope === 'project') return this.files.saveProject(projectPath, name, config)
    const previous = this.files.stored(projectPath, scope, name)
    if (previous !== undefined) await this.remove(projectPath, scope, name)
    try {
      await this.add(projectPath, scope, name, this.files.fileEntry(config, previous))
    } catch (e) {
      const restored = previous === undefined || (await this.add(projectPath, scope, name, previous).then(() => true, () => false))
      if (restored) throw e
      throw new Error(`${e instanceof Error ? e.message : String(e)} The previous ${name} couldn’t be put back.`)
    }
  }

  public async remove(projectPath: string, scope: McpConfigScope, name: string): Promise<void> {
    if (scope === 'project') return this.files.removeProject(projectPath, name)
    await this.cli(projectPath, ['remove', '-s', scope, '--', name])
  }

  private add(projectPath: string, scope: CliScope, name: string, entry: unknown): Promise<void> {
    return this.cli(projectPath, ['add-json', '-s', scope, '--', name, JSON.stringify(entry)])
  }
}
