// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange } from '@shared/protocol'

export type GitMark = 'mod' | 'add' | 'new' | 'conf' | 'ign'

const TIP: Record<GitMark, string> = {
  mod: 'Modified',
  add: 'Added',
  new: 'Untracked',
  conf: 'Conflicted',
  ign: 'Ignored'
}
const WORD: Record<GitMark, string> = { mod: 'modified', add: 'added', new: 'untracked', conf: 'conflicted', ign: 'ignored' }

export function gitMarkOf(f: Pick<FileChange, 'changeType' | 'conflicted'> | undefined): GitMark | null {
  if (!f) return null
  if (f.conflicted) return 'conf'
  if (f.changeType === 'D') return null
  return f.changeType === 'A' ? 'add' : f.changeType === 'N' ? 'new' : 'mod'
}

export const gitClass = (m: GitMark | null): string | undefined => (m ? `git-${m}` : undefined)
export const gitTip = (m: GitMark): string => TIP[m]
export const gitPathTip = (path: string, m: GitMark | null): string =>
  m ? `${path} — ${TIP[m]}` : path

export function GitWord({ mark }: { mark: GitMark | null }): React.JSX.Element | null {
  return mark ? <span className="vh"> {WORD[mark]}</span> : null
}
