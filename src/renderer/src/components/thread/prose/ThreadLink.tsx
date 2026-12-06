// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext, useEffect, useState } from 'react'
import { openOutside } from '../../browser/openOutside'
import { routesToBrowser } from '../../browser/routeLink'
import { Compass, Copy, DirIcon, FileTypeIcon, GlobeGlyph, Search } from '../../icons'
import { copyText } from '../../lib/clipboard'
import { RailMenu, type MenuPos } from '../../sidebar/RailMenu'
import { classifyMdUrl } from './fileLink'
import { FileLinkMenuContext, revealLabel, useFileMenu } from './useFileMenu'

export const LinkOpenContext = createContext<((href: string) => void) | null>(null)

type OpenFile = (e: { metaKey: boolean; ctrlKey: boolean }, path: string, line?: number) => void
export const FileLinkOpenContext = createContext<OpenFile | null>(null)

interface LinkFolders {
  kindOf(path: string): Promise<'file' | 'dir' | null>
  reveal(path: string): void
  finder(path: string): void
  copyPath(path: string): void
}
export const FileLinkFolderContext = createContext<LinkFolders | null>(null)

const LINE_TAIL = /^(.+?)(:\d+(?:[-–]\d+)?)$/

function FileName({ text, line }: { text: React.ReactNode; line: number | undefined }) {
  const m = typeof text === 'string' ? LINE_TAIL.exec(text) : null
  const tail = m ? m[2] : line ? `:${line}` : ''
  return (
    <>
      <span className="n">{m ? m[1] : text}</span>
      {tail && <span className="ln">{tail}</span>}
    </>
  )
}

function FolderAnchor({
  href,
  path,
  folders,
  label
}: {
  href: string | undefined
  path: string
  folders: LinkFolders
  label: React.ReactNode
}) {
  const menu = useFileMenu()
  const act = (fn: (p: string) => void) => () => {
    menu.close()
    fn(path)
  }
  return (
    <>
      <a
        href={href}
        className="fref"
        data-tip={path}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          folders.reveal(path)
        }}
        onContextMenu={menu.onContextMenu}
      >
        <DirIcon />
        <span className="n">{label}</span>
      </a>
      {menu.pos && (
        <RailMenu pos={menu.pos} onClose={menu.close}>
          <button onClick={act(folders.finder)}>
            <Search /> {revealLabel()}
          </button>
          <div className="rail-div" />
          <button onClick={act(folders.copyPath)}>
            <Copy /> Copy Path
          </button>
        </RailMenu>
      )}
    </>
  )
}

function FileAnchor({
  href,
  path,
  line,
  openFile,
  children
}: {
  href: string | undefined
  path: string
  line: number | undefined
  openFile: OpenFile
  children?: React.ReactNode
}) {
  const FileMenu = useContext(FileLinkMenuContext)
  const folders = useContext(FileLinkFolderContext)
  const fileMenu = useFileMenu()
  const [kind, setKind] = useState<'file' | 'dir' | null>(null)
  useEffect(() => {
    if (!folders) return
    let live = true
    void folders.kindOf(path).then((k) => live && setKind(k))
    return () => {
      live = false
    }
  }, [folders, path])
  if (kind === 'dir') return <FolderAnchor href={href} path={path} folders={folders!} label={children} />
  return (
    <>
      <a
        href={href}
        className="fref"
        data-tip={path}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          openFile(e, path, line)
        }}
        onContextMenu={FileMenu ? fileMenu.onContextMenu : undefined}
      >
        <FileTypeIcon name={path} />
        <FileName text={children} line={line} />
      </a>
      {FileMenu && fileMenu.pos && <FileMenu path={path} line={line} pos={fileMenu.pos} onClose={fileMenu.close} />}
    </>
  )
}

export function ThreadLink({ href, children }: { href?: string | undefined; children?: React.ReactNode }) {
  const openInApp = useContext(LinkOpenContext)
  const openFile = useContext(FileLinkOpenContext)
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const url = classifyMdUrl(href ?? '')
  if (url.kind === 'file' && openFile)
    return (
      <FileAnchor href={href} path={url.path} line={url.line} openFile={openFile}>
        {children}
      </FileAnchor>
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
