// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import '@xterm/xterm/css/xterm.css'
import { createPlainXterm, createXterm, type TerminalFactory } from './xtermHandle'
import { attachHost, detachHost, refitHost, takeQuiet, type TermGrid } from './termHosts'

export function TermViewport({
  terminalId,
  grid,
  createTerminal = createXterm
}: {
  terminalId: string
  grid?: TermGrid | undefined
  createTerminal?: TerminalFactory
}): React.JSX.Element {
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const handle = attachHost(terminalId, box, createTerminal, grid)
    if (!takeQuiet(terminalId)) handle.focus()
    const refit = (): void => refitHost(terminalId)
    const ro = new ResizeObserver(refit)
    ro.observe(box)
    window.addEventListener('resize', refit)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', refit)
      detachHost(terminalId, box)
    }
  }, [terminalId, createTerminal])

  return <div ref={boxRef} className="term-view" />
}

export function SheetTermViewport({ terminalId, grid }: { terminalId: string; grid: TermGrid }): React.JSX.Element {
  return <TermViewport terminalId={terminalId} grid={grid} createTerminal={createPlainXterm} />
}

export function TermGridProbe({
  onGrid,
  createTerminal = createPlainXterm
}: {
  onGrid: (grid: TermGrid) => void
  createTerminal?: TerminalFactory
}): React.JSX.Element {
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const el = document.createElement('div')
    el.className = 'term-host'
    box.appendChild(el)
    const handle = createTerminal()
    handle.mount(el)
    const grid = handle.fit()
    handle.dispose()
    el.remove()
    onGrid(grid)
  }, [])

  return <div ref={boxRef} className="term-view" />
}
