// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InlineDoc } from '@shared/protocol'
import { useStore } from '../../store'
import { isCmdOrCtrl } from './keyboard'

export function openFileFromEvent(
  e: { metaKey: boolean; ctrlKey: boolean },
  path: string,
  line?: number
): void {
  const s = useStore.getState()
  const open = isCmdOrCtrl(e) ? s.openFile : s.glanceFile
  if (line === undefined) open(path)
  else open(path, line)
}

export function openInlineFromEvent(e: { metaKey: boolean; ctrlKey: boolean }, label: string, doc: InlineDoc): void {
  if (isCmdOrCtrl(e)) void window.api.openFileViewer({ path: label, inline: doc })
  else useStore.getState().glanceInline(label, doc)
}
