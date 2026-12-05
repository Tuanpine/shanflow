// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { BrowserImage } from '@shared/protocol'
import { useStore } from '../../store'

export function useBrowserImage(addFiles: (files: File[]) => Promise<void>): void {
  const pending = useStore((s) => s.pendingBrowserImage)
  useEffect(() => {
    if (!pending) return
    useStore.getState().clearPendingBrowserImage()
    void addFiles([jpegFile(pending.name, pending.image)])
  }, [pending])
}

function jpegFile(name: string, image: BrowserImage): File {
  const bytes = Uint8Array.from(atob(image.jpeg), (c) => c.charCodeAt(0))
  return new File([bytes], name, { type: 'image/jpeg' })
}
