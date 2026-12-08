// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react'
import type { DiffIgnore, DiffLayout, FileChange, MdView } from '@shared/protocol'
import { langFromExt } from '@shared/file-lang'
import { MdDiff, MdSplitDiff } from '../components/diff/MdDiff'
import { MarkdownText } from '../components/thread/MarkdownText'
import { fullFileDiff } from '../components/diff/fullFileDiff'
import { makeLineTokenizer } from '../components/diff/diffTokens'
import { useHighlightReady } from '../fileviewer/highlight'
import { Code, Image } from '../components/icons'
import { FileFindBar } from '../components/FileFindBar'
import { formatSizeDelta } from '../components/changes/ChangesBrowser'
import { useDiffFind, useDiffFindKeys } from './useDiffFind'
import { buildModel, foldStep, type Opened } from './reader/model'
import { searchLines, splitRows, unifiedRows } from './reader/rows'
import { SideBySide } from './reader/SideBySide'
import { Unified } from './reader/Unified'
import { DiffBar, FileActs, FileIdent, SideTitles, type FileStep, type SideTitle } from './reader/ReaderBar'
import { useReaderNav, type FileNav } from './reader/useReaderNav'
import { useNarrow } from './reader/useNarrow'
import type { ViewNav } from './reader/views'
import { trace } from '../components/lib/trace'
import { useFullText } from './useFullText'
import { findingReveal, readerFindings, type ReaderFindings } from './readerFindings'
import type { ReaderOpts } from './ReaderSettingsMenu'

const log = trace('review')

export interface ChangePicking {
  active: boolean
  isOut: (path: string, b: number) => boolean
  toggle: (path: string, b: number, total: number) => void
  perChange: (f: FileChange) => boolean
}

export interface ReaderPrefs {
  layout: DiffLayout
  mdView: MdView
  opts: ReaderOpts
  onLayout: (l: DiffLayout) => void
  onMdView: (v: MdView) => void
  onOpt: (k: keyof ReaderOpts) => void
}

export function DiffPane({
  sessionId,
  selected,
  summary,
  layout,
  mdView,
  ignore = 'none',
  opts,
  onLayout,
  onMdView,
  onIgnore,
  onOpt,
  picking,
  fileNav,
  files,
  startAt,
  titles,
  openFile,
  srcCommit,
  ownHead = false,
  frame,
  head,
  openRef,
  fullText,
  findings
}: ReaderPrefs & {
  sessionId: string | null
  selected: FileChange | undefined
  summary: unknown
  ignore?: DiffIgnore
  onIgnore?: ((i: DiffIgnore) => void) | undefined
  picking?: ChangePicking | undefined
  fileNav?: FileNav | undefined
  files?: FileStep | undefined
  startAt?: { path: string; change: number } | null | undefined
  titles: SideTitle
  openFile?: ((path: string, line: number) => void) | undefined
  srcCommit?: string | null | undefined
  ownHead?: boolean
  frame?: ReactNode
  head?: ReactNode
  openRef?: MutableRefObject<(() => void) | null> | undefined
  fullText?: string | null | undefined
  findings?: ReaderFindings | undefined
}): React.JSX.Element {
  const full = useFullText(sessionId, selected, summary, fullText)
  const [opened, setOpened] = useState<Opened>(new Map())
  const [query, setQuery] = useState('')
  const navRef = useRef<ViewNav | null>(null)
  const findBarRef = useRef<HTMLDivElement>(null)
  useEffect(() => setOpened((o) => (o.size ? new Map() : o)), [selected?.path, opts.collapse])

  const [rootRef, narrow, readerEl] = useNarrow()
  const one: 'add' | 'del' | null =
    selected?.changeType === 'A' || selected?.changeType === 'N' ? 'add' : selected?.changeType === 'D' ? 'del' : null
  const split = layout === 'split' && !one && !narrow
  const preview = !!selected && /\.md$/i.test(selected.fileName) && mdView === 'preview'
  const [ra, rb] = findingReveal(findings)
  const model = useMemo(
    () =>
      selected
        ? buildModel(selected.hunks, full, { collapse: opts.collapse, opened, query, reveal: ra ? [ra, rb] : undefined })
        : null,
    [selected, full, opts.collapse, opened, query, ra, rb]
  )
  const fv = readerFindings(findings, selected?.path, model)
  const count = model?.changes.length ?? 0
  const findable = !!model && !selected?.binary && !preview && count + model.segs.length > 0
  const lines = useMemo(() => {
    if (!model || !findable) return []
    if (split) {
      const { l, r } = splitRows(model.segs, count)
      return searchLines([l, r])
    }
    return searchLines([unifiedRows(model.segs, count)])
  }, [model, findable, split, count])
  const find = useDiffFind(lines, selected?.path)
  useEffect(() => setQuery(find.open ? find.query : ''), [find.open, find.query])
  useDiffFindKeys(findable, find, findBarRef, readerEl)
  useEffect(() => {
    if (find.activeRow != null) navRef.current?.toRow(find.activeRow)
  }, [find.activeRow])

  const path = selected?.path
  const canOpen = !!openFile && !!selected && one !== 'del'
  const openAtCurrent = (b: number): void => {
    const c = model?.changes[b]
    if (canOpen && path) openFile!(path, c ? c.newAt : 1)
  }
  const navCur = useRef(0)
  const nav = useReaderNav({
    path,
    count,
    fileNav,
    navRef,
    startAt,
    holdAt: fv.holdAt,
    onOpen: canOpen ? () => openAtCurrent(navCur.current) : undefined
  })
  navCur.current = nav.cur
  if (openRef) openRef.current = canOpen ? () => openAtCurrent(nav.cur) : null

  const highlightReady = useHighlightReady()
  const lang = selected ? langFromExt(selected.fileName) : 'plain'
  const tok = useMemo(() => makeLineTokenizer(lang, highlightReady), [lang, highlightReady])
  const perChange = !!picking?.active && !!selected && !preview && picking.perChange(selected)
  const pickOut = picking?.isOut
  const pickToggle = picking?.toggle
  const isOut = useCallback(
    (b: number) => !!picking?.active && !!path && !!pickOut?.(path, b),
    [picking?.active, path, pickOut]
  )
  const keep = useMemo(
    () => (perChange && path && pickToggle ? { isOut, toggle: (b: number) => pickToggle(path, b, count) } : undefined),
    [perChange, path, pickToggle, isOut, count]
  )
  const onFold = useCallback((key: string, count: number) => {
    log('fold.open', { key, count })
    setOpened((s) => new Map(s).set(key, (s.get(key) ?? 0) + foldStep(count)))
  }, [])
  const openFileRef = useRef(openFile)
  openFileRef.current = openFile
  const openAt = useMemo(
    () => (canOpen && path ? (n: number) => openFileRef.current!(path, n) : undefined),
    [canOpen, path]
  )

  if (!selected) return <div className="review-diff reader empty" ref={rootRef} />
  const viewProps = {
    model: model!,
    tok,
    wrap: opts.wrap,
    cur: nav.cur,
    onCur: nav.setCur,
    keep,
    isOut,
    openAt,
    onFold,
    marks: find.open ? find.byRow : undefined,
    navRef,
    findings: fv.view
  }
  return (
    <div
      className={`review-diff reader${split ? ' split' : ' uni'}${opts.wrap ? ' wrap' : ''}${keep ? ' keeping' : ''}${one ? ` one-${one}` : ''}`}
      style={{ ['--gd' as string]: model!.digits } as React.CSSProperties}
      data-src-path={selected.path}
      data-src-commit={srcCommit}
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={nav.onKeyDown}
    >
      <div className="bar">
        {ownHead && (
          <div className="row r1">
            <FileIdent file={selected} />
            <FileActs onOpen={canOpen ? () => openAtCurrent(nav.cur) : undefined} files={files} />
            <span className="grow" />
            {frame}
          </div>
        )}
        <DiffBar
          cur={nav.cur}
          count={count}
          canPrev={nav.canPrev}
          canNext={nav.canNext}
          onStep={nav.step}
          layout={one ? null : split ? 'split' : 'unified'}
          narrow={narrow}
          onLayout={onLayout}
          ignore={ignore}
          onIgnore={one ? undefined : onIgnore}
          collapse={(preview ? full != null : sessionId || full != null) && !one ? opts.collapse && opened.size === 0 : null}
          onCollapse={() => (opts.collapse && opened.size ? setOpened(new Map()) : onOpt('collapse'))}
          sync={split ? opts.syncScroll : null}
          onSync={() => onOpt('syncScroll')}
          wrap={opts.wrap}
          onWrap={() => onOpt('wrap')}
          extra={/\.md$/i.test(selected.fileName) && <MdToggle preview={preview} onMdView={onMdView} />}
        />
        {find.open && (
          <div className="dfind" ref={findBarRef}>
            <FileFindBar
              label="Find in this diff"
              query={find.query}
              count={find.count}
              onQuery={find.setQuery}
              onNext={find.next}
              onPrev={find.prev}
              onClose={find.close}
            />
          </div>
        )}
      </div>
      {head}
      {!selected.binary && !preview && <SideTitles t={titles} split={split} one={one} />}
      {selected.binary ? (
        <div className="dbody-note">Binary file — not shown. {formatSizeDelta(selected.sizeDelta)}.</div>
      ) : preview ? (
        <MdBody file={selected} full={opts.collapse ? null : full} split={split} one={one} />
      ) : count === 0 && model!.segs.length === 0 ? (
        <div className="dbody-note">
          {ignore !== 'none' ? 'No changes once whitespace is ignored.' : 'No line changes to show.'}
        </div>
      ) : split ? (
        <SideBySide {...viewProps} sync={opts.syncScroll} />
      ) : (
        <Unified {...viewProps} />
      )}
      {findings?.foot}
    </div>
  )
}

function MdToggle({ preview, onMdView }: { preview: boolean; onMdView: (v: MdView) => void }): React.JSX.Element {
  return (
    <button
      type="button"
      className="icon-btn rd-btn md-toggle"
      aria-pressed={preview}
      onClick={() => onMdView(preview ? 'code' : 'preview')}
      data-tip={preview ? 'Show source' : 'Preview'}
      aria-label="Toggle rendered markdown preview"
    >
      {preview ? <Code /> : <Image />}
    </button>
  )
}

function MdBody({ file, full, split, one }: { file: FileChange; full: string | null; split: boolean; one: 'add' | 'del' | null }): React.JSX.Element {
  if (one === 'add')
    return (
      <div className="md-body">
        <div className="md-preview">
          <MarkdownText text={file.hunks.filter((h) => h.type === 'add').map((h) => h.text).join('\n')} doc />
        </div>
      </div>
    )
  const rows = full != null ? fullFileDiff(full, file.hunks) : file.hunks
  return <div className="md-body">{split ? <MdSplitDiff hunks={rows} /> : <MdDiff hunks={rows} />}</div>
}
