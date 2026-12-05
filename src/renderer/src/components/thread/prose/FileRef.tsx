// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useState } from 'react'
import { useStore } from '../../../store'
import { RailMenu, type MenuPos } from '../../sidebar/RailMenu'
import { FileDoc, Compass, Folder, Search, Copy, Network } from '../../icons'
import { activateProps } from '../../lib/activate'
import { copyText } from '../../lib/clipboard'
import { openFileFromEvent } from '../../lib/openFile'
import { trace } from '../../lib/trace'
import { shortestUniqueSuffix, splitName } from '../../lib/uniqueSuffix'
import { splitOnSeparators } from './userText'

const log = trace('thread')

const revealLabel = (): string =>
  navigator.userAgent.includes('Mac') ? 'Reveal in Finder' : 'Show in File Explorer'

export function FileRef({ path, shown }: { path: string; shown: string }) {
  const [menu, setMenu] = useState<MenuPos | null>(null)
  const browseFile = useStore((s) => s.browseFile)
  const { dir, base } = splitName(shown)

  const act = (name: string, fn: () => void): void => {
    log('fileref', { action: name })
    fn()
    setMenu(null)
  }

  return (
    <>
      <span
        className="fref"
        {...activateProps((e) => openFileFromEvent(e, path))}
        data-tip={path}
        onContextMenu={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setMenu({ x: e.clientX, y: e.clientY })
        }}
      >
        <FileDoc />
        <span className="n">
          {dir && <span className="dir">{dir}</span>}
          {base}
        </span>
      </span>
      {menu && (
        <RailMenu pos={menu} onClose={() => setMenu(null)}>
          <button onClick={() => act('browser', () => void window.api.openInBrowser(path))}>
            <Compass /> Open in your browser ↗
          </button>
          <button onClick={() => act('files', () => browseFile(path))}>
            <Folder /> Open in Files
          </button>
          <button onClick={() => act('reveal', () => void window.api.showInFinder(path))}>
            <Search /> {revealLabel()}
          </button>
          <div className="rail-div" />
          <button onClick={() => act('copy-path', () => void copyText(path))}>
            <Copy /> Copy Path
          </button>
          <button onClick={() => act('copy-ref', () => void copyText(`@${path}`))}>
            <Network /> Copy Reference
          </button>
        </RailMenu>
      )}
    </>
  )
}

export function PathRef({ raw, resolved }: { raw: string; resolved: Record<string, string> }) {
  const abs = resolved[raw]
  if (abs) return <FileRef path={abs} shown={shortestUniqueSuffix(abs, Object.values(resolved))} />
  const segments = splitOnSeparators(raw)
  const last = segments.length - 1
  return (
    <span className="path">
      {last > 0 && (
        <span className="dir">
          {segments.slice(0, last).map((s, i) => (
            <Fragment key={i}>
              {s}
              <wbr />
            </Fragment>
          ))}
        </span>
      )}
      {segments[last]}
    </span>
  )
}
