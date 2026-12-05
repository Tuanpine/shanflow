// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileChange } from '@shared/protocol'

export interface FileNode {
  kind: 'file'
  file: FileChange
}

export interface FolderNode {
  kind: 'folder'
  name: string
  path: string
  additions: number
  deletions: number
  children: TreeNode[]
  files: FileChange[]
}

export type TreeNode = FileNode | FolderNode

interface Building {
  seg: string
  path: string
  folders: Map<string, Building>
  files: FileChange[]
}

export function buildChangesTree(
  files: FileChange[],
  opts: { compact?: boolean } = {}
): TreeNode[] {
  const compactChains = opts.compact ?? true
  const root: Building = { seg: '', path: '', folders: new Map(), files: [] }
  for (const f of files) {
    const segs = f.dir.split('/').filter(Boolean)
    let node = root
    for (const seg of segs) {
      let child = node.folders.get(seg)
      if (!child) {
        child = { seg, path: node.path ? `${node.path}/${seg}` : seg, folders: new Map(), files: [] }
        node.folders.set(seg, child)
      }
      node = child
    }
    node.files.push(f)
  }
  return convert(root, compactChains).children
}

export function collectFiles(node: FolderNode): FileChange[] {
  return node.files
}

export function collectFolderPaths(nodes: TreeNode[]): string[] {
  const out: string[] = []
  for (const n of nodes) {
    if (n.kind === 'folder') {
      out.push(n.path)
      out.push(...collectFolderPaths(n.children))
    }
  }
  return out
}

function convert(
  b: Building,
  compactChains: boolean
): { children: TreeNode[]; additions: number; deletions: number; files: FileChange[] } {
  const folders = [...b.folders.values()]
    .map((child) => {
      const node = toFolderNode(child, compactChains)
      return compactChains ? compact(node) : node
    })
    .sort((a, z) => a.name.localeCompare(z.name))
  const fileNodes: FileNode[] = b.files
    .slice()
    .sort((a, z) => a.fileName.localeCompare(z.fileName))
    .map((file) => ({ kind: 'file', file }))
  const additions =
    folders.reduce((s, n) => s + n.additions, 0) + b.files.reduce((s, f) => s + f.additions, 0)
  const deletions =
    folders.reduce((s, n) => s + n.deletions, 0) + b.files.reduce((s, f) => s + f.deletions, 0)
  const files = [...folders.flatMap((n) => n.files), ...fileNodes.map((n) => n.file)]
  return { children: [...folders, ...fileNodes], additions, deletions, files }
}

function toFolderNode(b: Building, compactChains: boolean): FolderNode {
  const { children, additions, deletions, files } = convert(b, compactChains)
  return { kind: 'folder', name: b.seg, path: b.path, additions, deletions, children, files }
}

function compact(node: FolderNode): FolderNode {
  let out = node
  while (out.children.length === 1) {
    const only = out.children[0]
    if (!only || only.kind !== 'folder') break
    out = {
      kind: 'folder',
      name: `${out.name}/${only.name}`,
      path: only.path,
      additions: only.additions,
      deletions: only.deletions,
      children: only.children,
      files: only.files
    }
  }
  return out
}
