// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function browserFocused(): boolean {
  const el = document.activeElement
  return !!el && (!!el.closest('.brw') || el.matches('webview[data-page]'))
}
