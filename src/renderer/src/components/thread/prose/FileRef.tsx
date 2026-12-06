// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment } from 'react'
import { useStore } from '../../../store'
import { Compass, FileTypeIcon, Folder, Network } from '../../icons'
import { activateProps } from '../../lib/activate'
import { copyText } from '../../lib/clipboard'
import { openFileFromEvent } from '../../lib/openFile'
import { FileMenu } from './FileMenu'
import { useFileMenu } from './useFileMenu'
import { shortestUniqueSuffix, splitName } from '../../lib/uniqueSuffix'
import { splitOnSeparators } from './userText'

export function FileRef({ path, shown }: { path: string; shown: string }) {
  const menu = useFileMenu()
  const browseFile = useStore((s) => s.browseFile)
  const { dir, base } = splitName(shown)

  const act = (fn: () => void) => () => {
    menu.close()
    fn()
  }

  return (
    <>
      <span
        className="fref"
        {...activateProps((e) => openFileFromEvent(e, path))}
        data-tip={path}
        onContextMenu={menu.onContextMenu}
      >
        <FileTypeIcon name={path} />
        <span className="n">
          {dir && <span className="dir">{dir}</span>}
          {base}
        </span>
      </span>
      {menu.pos && (
        <FileMenu
          path={path}
          pos={menu.pos}
          onClose={menu.close}
          copies={
            <button onClick={act(() => void copyText(`@${path}`))}>
              <Network /> Copy Reference
            </button>
          }
        >
          <button onClick={act(() => browseFile(path))}>
            <Folder /> Open in Files
          </button>
          <button onClick={act(() => void window.api.openInBrowser(path))}>
            <Compass /> Open in your browser ↗
          </button>
        </FileMenu>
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
