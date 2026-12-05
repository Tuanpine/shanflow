// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from '../lib/trace'

const log = trace('sidebar')

export const MIN_W = 180
export const MAX_W = 480

export function startResize(e: React.MouseEvent) {
  e.preventDefault()
  const handle = e.currentTarget as HTMLElement
  handle.classList.add('active')
  const zoom = parseFloat(document.documentElement.style.zoom) || 1
  const onMove = (ev: MouseEvent) => {
    const w = Math.min(MAX_W, Math.max(MIN_W, Math.round(ev.clientX / zoom)))
    document.documentElement.style.setProperty('--sidebar-w', `${w}px`)
  }
  const onUp = () => {
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
    handle.classList.remove('active')
    document.body.style.userSelect = ''
    const width = getComputedStyle(document.documentElement)
      .getPropertyValue('--sidebar-w')
      .trim()
    log('resize-commit', { width })
    localStorage.setItem('sidebarWidth', width)
  }
  document.body.style.userSelect = 'none'
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}
