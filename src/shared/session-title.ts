// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const NEW_SESSION_TITLE = 'New session'

export function placeholderTitle(prompt: string): string {
  return prompt.slice(0, 60)
}

export function isUntitled(title: string | undefined): boolean {
  return !title || title === NEW_SESSION_TITLE
}
