// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangeType, FileChange } from '@shared/protocol'
import type { TurnChangeFile, TurnChangePoint } from '../ports'
import { pathInProject } from '../platform/project-path'
import { fileDiff } from './cards'
import type { ServerNotification } from './server/protocol/ServerNotification'
import type { PatchApplyStatus } from './server/protocol/v2/PatchApplyStatus'

const WROTE: ReadonlySet<PatchApplyStatus> = new Set(['completed', 'failed'])
const BORN: ReadonlySet<ChangeType> = new Set(['A', 'R'])

export class CodexChangePoints {
  private readonly seen = new Set<string>()
  private readonly files = new Map<string, TurnChangeFile>()

  public constructor(
    private readonly cwd: string,
    private readonly prompt: string
  ) {}

  public observe(n: ServerNotification): void {
    if (n.method !== 'item/completed') return
    const { item } = n.params
    if (item.type !== 'fileChange' || !WROTE.has(item.status) || this.seen.has(item.id)) return
    this.seen.add(item.id)
    for (const change of item.changes) this.record(fileDiff(change, this.cwd))
  }

  public take(anchor: string | undefined): TurnChangePoint | undefined {
    if (this.files.size === 0) return undefined
    const files = [...this.files.values()]
    this.files.clear()
    return { prompt: this.prompt, files, ...(anchor === undefined ? {} : { checkpointUuid: anchor }) }
  }

  private record(diff: FileChange): void {
    const { changeType, additions, deletions, hunks } = diff
    const path = pathInProject(this.cwd, diff.path)
    const oldPath = diff.oldPath === undefined ? undefined : pathInProject(this.cwd, diff.oldPath)
    const source = oldPath === undefined ? undefined : this.files.get(oldPath)
    if (source) this.merge({ ...source, path, changeType: source.changeType === 'A' ? 'A' : 'R', hunks: [...source.hunks] })
    this.merge({ path, changeType, additions, deletions, hunks: [...hunks] })
    if (oldPath === undefined) return
    this.files.delete(oldPath)
    if (!source || !BORN.has(source.changeType)) this.merge({ path: oldPath, changeType: 'D', additions: 0, deletions: 0, hunks: [] })
  }

  private merge(file: TurnChangeFile): void {
    const prev = this.files.get(file.path)
    if (!prev) {
      this.files.set(file.path, file)
      return
    }
    const changeType = netChangeType(prev.changeType, file.changeType)
    if (changeType === null) {
      this.files.delete(file.path)
      return
    }
    prev.changeType = changeType
    prev.additions += file.additions
    prev.deletions += file.deletions
    prev.hunks.push(...file.hunks)
  }
}

function netChangeType(first: ChangeType, next: ChangeType): ChangeType | null {
  if (next === 'D') return BORN.has(first) ? null : 'D'
  return first === 'D' ? 'M' : first
}
