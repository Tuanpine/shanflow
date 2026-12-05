// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const blockItemId = (messageId: string, index: number): string => `${messageId}:${index}`

export const reportItemId = (promptId: string): string => `${promptId}:report`
