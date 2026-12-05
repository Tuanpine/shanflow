// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path

export const frefTarget = (path: string, root: string | undefined): string => (root ? `${root}/${path}` : path)

export const frefShown = (path: string, root: string | undefined): string => (root ? `${folderName(root)}/${path}` : path)
