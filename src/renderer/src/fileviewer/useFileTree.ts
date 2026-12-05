// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { DirEntry } from '@shared/protocol'
import { trace } from '../components/lib/trace'
import { collapseStep, expandStep, folderOf, pathAncestors } from '../components/lib/treeCollapse'

const log = trace('fileviewer')

export interface FileTreeModel {
  children: Record<string, DirEntry[]>
  expanded: ReadonlySet<string>
  isExpanded: (dirPath: string) => boolean
  toggle: (dirPath: string) => void
  expandStep: () => void
  canExpand: boolean
  collapseStep: () => void
  refresh: () => void
}

function expandedKey(projectId: string): string {
  return `fileTreeExpanded.${projectId}`
}

function readExpanded(projectId: string): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(expandedKey(projectId)) ?? '[]')
    return new Set(Array.isArray(raw) ? (raw as string[]) : [])
  } catch {
    return new Set()
  }
}

function loadDir(
  projectId: string,
  dirPath: string,
  setChildren: Dispatch<SetStateAction<Record<string, DirEntry[]>>>,
  setLoading: Dispatch<SetStateAction<ReadonlySet<string>>>
): void {
  setLoading((prev) => new Set(prev).add(dirPath))
  window.api
    .listProjectDir(projectId, dirPath)
    .then((entries) => setChildren((prev) => ({ ...prev, [dirPath]: entries })))
    .catch((err) => {
      log.error('listProjectDir', { dirPath, err: String(err) })
      setChildren((prev) => ({ ...prev, [dirPath]: [] }))
    })
    .finally(() =>
      setLoading((prev) => {
        const next = new Set(prev)
        next.delete(dirPath)
        return next
      })
    )
}

export function useFileTree(
  projectId: string | undefined,
  revealPath?: string | undefined,
  revealDirs?: ReadonlySet<string> | undefined,
  selectedDir?: string | undefined
): FileTreeModel {
  const [children, setChildren] = useState<Record<string, DirEntry[]>>({})
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [loading, setLoading] = useState<ReadonlySet<string>>(new Set())

  const load = useCallback(
    (dirPath: string): void => {
      if (projectId) loadDir(projectId, dirPath, setChildren, setLoading)
    },
    [projectId]
  )

  useEffect(() => {
    setChildren({})
    setExpanded(projectId ? readExpanded(projectId) : new Set())
    setLoading(new Set())
    if (projectId) load('')
  }, [projectId, load])

  useEffect(() => {
    const wanted = revealDirs ? new Set([...expanded, ...revealDirs]) : expanded
    for (const dirPath of wanted) {
      if (!children[dirPath] && !loading.has(dirPath)) load(dirPath)
    }
  }, [expanded, revealDirs, children, loading, load])

  useEffect(() => {
    if (!revealPath) return
    const ancestors = pathAncestors(revealPath)
    if (ancestors.length === 0) return
    setExpanded((prev) => {
      const next = new Set(prev)
      let changed = false
      for (const a of ancestors) if (!next.has(a)) (next.add(a), (changed = true))
      return changed ? next : prev
    })
  }, [revealPath])

  useEffect(() => {
    if (projectId) localStorage.setItem(expandedKey(projectId), JSON.stringify([...expanded]))
  }, [projectId, expanded])

  const toggle = useCallback((dirPath: string): void => {
    setExpanded((prev) => {
      const next = new Set(prev)
      next.has(dirPath) ? next.delete(dirPath) : next.add(dirPath)
      log('tree.toggle', { dirPath, expanded: next.has(dirPath) })
      return next
    })
  }, [])

  const refresh = useCallback((): void => {
    setChildren({})
    if (projectId) load('')
  }, [projectId, load])

  const known = Object.values(children).flatMap((entries) =>
    entries.filter((e) => e.kind === 'dir' && !e.ignored).map((e) => e.path)
  )
  const toExpand = expandStep(expanded, selectedDir, known)
  const expand = (): void => {
    log('tree.expand', { from: expanded.size, to: toExpand.size })
    setExpanded(toExpand)
  }

  const collapse = useCallback((): void => {
    setExpanded((prev) => {
      const next = collapseStep(prev, selectedDir ?? folderOf(revealPath))
      log('tree.collapse', { from: prev.size, to: next.size })
      return next
    })
  }, [revealPath, selectedDir])

  return {
    children,
    expanded,
    isExpanded: (p) => expanded.has(p),
    toggle,
    expandStep: expand,
    canExpand: toExpand.size > expanded.size,
    collapseStep: collapse,
    refresh
  }
}
