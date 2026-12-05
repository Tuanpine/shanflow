// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function slugFromTask(text: string): string {
  const slug = text
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .slice(0, 4)
    .join('-')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
    .replace(/-$/, '')
  if (slug) return slug
  return text.trim() ? 'task' : ''
}

export function sanitizeName(v: string): string {
  return v.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-')
}

export function typedWorktreeName(v: string): string {
  return v.replace(/\s+/g, '-').replace(/[^A-Za-z0-9._-]/g, '')
}

export function sanitizeBranch(v: string): string {
  return v.replace(/[^A-Za-z0-9._/-]+/g, '-').replace(/-+/g, '-')
}

export const defaultWorktreeBranch = (name: string): string => `wt/${name}`

export const worktreeBranch = (pick: { name: string } | null | undefined, name: string): string =>
  pick?.name ?? defaultWorktreeBranch(name)

export const branchNamesWorktree = (branch: string, name: string): boolean =>
  branch === defaultWorktreeBranch(name) || branch.replace(/\//g, '-') === name

export function stripWtPrefix(branch: string): string {
  return branch.startsWith('wt/') ? branch.slice(3) : branch
}

export function freeName(base: string, taken: (name: string) => boolean): string {
  let name = base
  for (let i = 2; taken(name); i++) name = `${base}-${i}`
  return name
}

export function worktreeNameFromTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32).replace(/-$/, '')
}
