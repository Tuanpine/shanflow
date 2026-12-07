// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useState } from 'react'
import type { Workspace, WorkspaceColor } from '@shared/protocol'
import { docZoom } from '../../fontScale'

export function wsMarkChars(name: string): string[] {
  const word = name.trim().split(/\s/)[0]!
  const ch = Array.from(new Intl.Segmenter().segment(word), (s) => s.segment)
  const first = ch[0] ?? ''
  if (/\p{Extended_Pictographic}/u.test(first)) return [first]
  return [first.toUpperCase(), ...ch.slice(1, 3)]
}

const FIT = {
  bar: { room: 21, size: [10, 8] },
  list: { room: 17, size: [8.5, 7] }
} as const
type TileKind = keyof typeof FIT

let probe: HTMLSpanElement | undefined

function fitMark(mark: string, kind: TileKind): number {
  const { room, size } = FIT[kind]
  if (!probe?.isConnected) {
    probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;visibility:hidden;white-space:pre;font:var(--fw-semibold) 10px/1 var(--font-ui)'
    document.body.appendChild(probe)
  }
  const p = probe
  p.textContent = mark
  let fs: number = size[0]
  const width = (): number => {
    p.style.fontSize = `${fs}px`
    return p.getBoundingClientRect().width / docZoom()
  }
  while (width() > room && fs > size[1]) fs -= 0.5
  return fs
}

export function WsMark({ name, kind }: { name: string; kind: TileKind }) {
  const mark = wsMarkChars(name).join('')
  const set = FIT[kind].size[0]
  const [fs, setFs] = useState<number>(set)
  useLayoutEffect(() => {
    let live = true
    const fit = (): void => {
      if (live) setFs(fitMark(mark, kind))
    }
    fit()
    void document.fonts?.ready.then(fit)
    return () => {
      live = false
    }
  }, [mark, kind])
  return <span style={fs === set ? undefined : { fontSize: fs }}>{mark}</span>
}

export const wsVars = (color: WorkspaceColor): React.CSSProperties =>
  ({ '--ws': `var(--ws-${color})`, '--ws-on': `var(--ws-on-${color}, #fff)` }) as React.CSSProperties

export const wsColor = (ws: Workspace): React.CSSProperties => wsVars(ws.color ?? 'slate')

export function WsTile({ ws, initial }: { ws: Workspace; initial?: boolean }) {
  return (
    <i className="ws-ini" style={wsColor(ws)} aria-hidden="true">
      {initial ? wsMarkChars(ws.name)[0] : <WsMark name={ws.name} kind="list" />}
    </i>
  )
}
