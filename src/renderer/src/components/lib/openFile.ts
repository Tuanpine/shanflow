// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InlineDoc } from '@shared/protocol'
import { useStore } from '../../store'
import { resolveActive } from '../../store/slices/glance'
import { filesRoot } from '../../store/files-root'
import { copyText } from './clipboard'
import { isCmdOrCtrl } from './keyboard'

export function openFileFromEvent(e: { metaKey: boolean; ctrlKey: boolean }, path: string, line?: number): void {
  const s = useStore.getState()
  const open = isCmdOrCtrl(e) ? s.openFile : s.glanceFile
  if (line === undefined) open(path)
  else open(path, line)
}

export function openInlineFromEvent(
  e: { metaKey: boolean; ctrlKey: boolean },
  label: string,
  doc: InlineDoc,
  line?: number
): void {
  if (isCmdOrCtrl(e)) void window.api.openFileViewer({ path: label, inline: doc, line })
  else useStore.getState().glanceInline(label, doc, line)
}

const PLAIN = { metaKey: false, ctrlKey: false }

export async function openAtRef(
  at: { sessionId: string; ref: string; path: string; line?: number | undefined },
  e: { metaKey: boolean; ctrlKey: boolean } = PLAIN
): Promise<void> {
  const text = await window.api.readFileAtRef(at.sessionId, at.ref, at.path)
  if (text === null) openFileFromEvent(e, at.path, at.line)
  else openInlineFromEvent(e, `${at.path} · ${at.ref}`, { id: `${at.ref}:${at.path}`, text }, at.line)
}

const kinds = new Map<string, Promise<'file' | 'dir' | null>>()

export const linkFolders = {
  kindOf: (path: string): Promise<'file' | 'dir' | null> => {
    const abs = resolveActive(useStore.getState(), path)
    let kind = kinds.get(abs)
    if (!kind) {
      if (kinds.size >= 500) kinds.clear()
      kind = window.api.pathKind(abs)
      kinds.set(abs, kind)
    }
    return kind
  },
  reveal: (path: string): void => {
    const s = useStore.getState()
    const abs = resolveActive(s, path)
    const root = filesRoot(s, s.sessions.find((x) => x.id === s.activeId)?.projectId)
    if (root && abs.startsWith(`${root}/`)) s.browseFolder(abs.slice(root.length + 1))
    else void window.api.showInFinder(abs)
  },
  finder: (path: string): void => void window.api.showInFinder(resolveActive(useStore.getState(), path)),
  copyPath: (path: string): void => void copyText(resolveActive(useStore.getState(), path))
}
