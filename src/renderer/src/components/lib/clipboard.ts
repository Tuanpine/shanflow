// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'

export function useCopyFeedback(
  getText: () => string,
  resetMs = 1800
): { copied: boolean; copy: () => void } {
  const [copied, setCopied] = useState(false)
  const copy = (): void => {
    void copyText(getText()).then((ok) => {
      if (!ok) return
      setCopied(true)
      setTimeout(() => setCopied(false), resetMs)
    })
  }
  return { copied, copy }
}

export async function copyText(t: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(t)
      return true
    } catch {
      return execCopy(t)
    }
  }
  return execCopy(t)
}

function execCopy(t: string): boolean {
  const ta = document.createElement('textarea')
  ta.value = t
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    ta.remove()
  }
}
