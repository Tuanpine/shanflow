// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext, useState } from 'react'
import { openOutside } from '../../browser/openOutside'
import { routesToBrowser } from '../../browser/routeLink'
import { Compass, Copy, GlobeGlyph } from '../../icons'
import { copyText } from '../../lib/clipboard'
import { RailMenu, type MenuPos } from '../../sidebar/RailMenu'
import { classifyMdUrl } from './fileLink'

export const LinkOpenContext = createContext<((href: string) => void) | null>(null)

type OpenFile = (e: { metaKey: boolean; ctrlKey: boolean }, path: string, line?: number) => void
export const FileLinkOpenContext = createContext<OpenFile | null>(null)

export function ThreadLink({ href, children }: { href?: string | undefined; children?: React.ReactNode }) {
  const openInApp = useContext(LinkOpenContext)
  const openFile = useContext(FileLinkOpenContext)
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const url = classifyMdUrl(href ?? '')
  if (url.kind === 'file' && openFile)
    return (
      <a
        href={href}
        data-tip={url.path}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          openFile(e, url.path, url.line)
        }}
      >
        {children}
      </a>
    )
  const web = url.kind === 'web' ? href : undefined
  if (!openInApp || !web)
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  const act = (fn: () => void) => () => {
    setMenu(null)
    fn()
  }
  return (
    <>
      <a
        href={web}
        target="_blank"
        rel="noreferrer"
        onClick={(e) => {
          if (!routesToBrowser(web)) return
          e.preventDefault()
          openInApp(web)
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        {children}
      </a>
      {menu && (
        <RailMenu pos={menu} onClose={() => setMenu(null)}>
          <button onClick={act(() => openInApp(web))}>
            <GlobeGlyph /> Open in the Browser
          </button>
          <button onClick={act(() => openOutside(web))}>
            <Compass /> Open in your browser ↗
          </button>
          <div className="rail-div" />
          <button onClick={act(() => void copyText(web))}>
            <Copy /> Copy address
          </button>
        </RailMenu>
      )}
    </>
  )
}
