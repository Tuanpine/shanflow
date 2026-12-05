// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Slice } from './kit'

const api = window.api

export interface MediaSlice {
  readImageFile(path: string): Promise<string | null>
  copyImage(dataUrl: string): Promise<void>
}

export const createMediaSlice: Slice<MediaSlice> = () => ({
  readImageFile: (path) => api.readImageFile(path),
  copyImage: (dataUrl) => api.copyImage(dataUrl)
})
