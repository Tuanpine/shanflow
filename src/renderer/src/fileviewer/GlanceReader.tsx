// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import type { DiffLine, InlineDoc } from '@shared/protocol'
import { langFromExt } from '@shared/file-lang'
import { Diff } from '../components/diff/Diff'
import { PlacementShell } from '../components/lib/placement/PlacementShell'
import { SurfaceHead } from '../components/lib/placement/SurfaceHead'
import type { InWindowPlacement, PlacementMode } from '../components/lib/placement/mode'
import { isComposing, isEditableTarget } from '../components/lib/keyboard'
import { trace } from '../components/lib/trace'
import { useFileReader } from './useFileReader'
import { Breadcrumb, ReaderBody, ReaderFaces } from './ReaderParts'
import { QuickHead } from './QuickHead'
import { DiagramDownload, ImageTools } from './ImageTools'
import { useImageZoom } from './useImageZoom'
import { FILES_RUNGS } from './filesPlacement'
import { MaximizeButton } from '../components/lib/placement/MaximizeButton'

const log = trace('fileviewer')

interface FrameProps {
  path: string
  onOpenWindow: () => void
  placement?: InWindowPlacement | undefined
  onPlacement?: ((m: PlacementMode) => void) | undefined
  onBack?: (() => void) | undefined
  maximized?: boolean | undefined
  onToggleMaximize?: (() => void) | undefined
  onClose?: (() => void) | undefined
  overlayAbove?: (() => boolean) | undefined
  onWalk?: ((dir: 1 | -1) => void) | undefined
}

const WALK_KEYS: Record<string, 1 | -1> = { ArrowLeft: -1, ArrowRight: 1 }

export function GlanceReader({
  line,
  inline,
  diff,
  ...frame
}: FrameProps & {
  line?: number | undefined
  inline?: InlineDoc | undefined
  diff?: DiffLine[] | undefined
}): React.JSX.Element {
  return diff ? <DiffGlance diff={diff} {...frame} /> : <FileGlance line={line} inline={inline} {...frame} />
}

function FileGlance({
  line,
  inline,
  ...frame
}: FrameProps & { line: number | undefined; inline: InlineDoc | undefined }): React.JSX.Element {
  const reader = useFileReader(frame.path, line, inline)
  const image = useImageZoom(reader.bodyRef, inline?.id ?? frame.path)
  const quick = !frame.onPlacement
  const content = reader.content
  const quickActions =
    content?.kind === 'image' ? (
      <ImageTools content={content} zoom={image} />
    ) : (
      <>
        {reader.rk === 'mermaid' && !reader.raw && <DiagramDownload bodyRef={reader.bodyRef} path={frame.path} />}
        <ReaderFaces reader={reader} />
      </>
    )
  return (
    <GlanceFrame
      {...frame}
      actions={quick ? quickActions : <ReaderFaces reader={reader} rule={frame.placement === 'full'} />}
      keys={content?.kind === 'image' ? image.key : undefined}
      body={<ReaderBody reader={reader} image={image} imageTools={!quick} onOpenWindow={frame.onOpenWindow} />}
    />
  )
}

function DiffGlance({ diff, ...frame }: FrameProps & { diff: DiffLine[] }): React.JSX.Element {
  const scrollRef = useRef<HTMLDivElement>(null)
  return (
    <GlanceFrame
      {...frame}
      body={
        <div className="glance-bodywrap">
          <div className="glance-body glance-diff" ref={scrollRef} tabIndex={-1}>
            <Diff hunks={diff} lang={langFromExt(frame.path)} scrollRef={scrollRef} signs />
          </div>
        </div>
      }
    />
  )
}

function GlanceFrame({
  path,
  onOpenWindow,
  placement,
  onPlacement,
  onBack,
  maximized,
  onToggleMaximize,
  onClose,
  overlayAbove,
  onWalk,
  actions,
  keys,
  body
}: FrameProps & {
  actions?: ReactNode
  keys?: ((e: React.KeyboardEvent) => boolean) | undefined
  body: ReactNode
}): React.JSX.Element {
  const title = <Breadcrumb path={path} />
  const promote = (): void => {
    log('glance-promote', { path })
    onOpenWindow()
  }
  const frameRef = useRef<HTMLDivElement>(null)
  useOverlayFocus(frameRef, placement === 'popover')
  const onFrameKey = (e: React.KeyboardEvent): void => {
    if (keys?.(e)) return
    const dir = WALK_KEYS[e.key]
    if (onWalk && dir && !e.defaultPrevented && !isEditableTarget(e.target as HTMLElement) && !overlayAbove?.()) {
      e.preventDefault()
      onWalk(dir)
      return
    }
    if (e.key !== 'Enter' || e.defaultPrevented || isComposing(e) || overlayAbove?.()) return
    const t = e.target as HTMLElement
    if (isEditableTarget(t) || t.closest('button, a, [role="button"], [role^="menu"]')) return
    e.preventDefault()
    promote()
  }

  if (!onPlacement) {
    const head = <QuickHead title={title} actions={actions} onOpenWindow={promote} onClose={onClose} />
    return (
      <div className="glance-frame" ref={frameRef} onKeyDown={onFrameKey}>
        <PlacementShell
          overlayAbove={overlayAbove}
          placement="popover"
          draggable
          resizable
          allowedModes={[]}
          onPlacement={() => {}}
          label="File"
          title={title}
          head={head}
          onClose={onClose ?? (() => {})}
          closeTitle="Close file"
        >
          {body}
        </PlacementShell>
      </div>
    )
  }

  const narrow = placement !== 'full'
  return (
    <div className={`glance-reader${narrow ? ' docked' : ''}${maximized ? ' maximized' : ''}`}>
      <SurfaceHead
        dock={narrow}
        back={onBack ? { label: 'Files', title: 'Back', onClick: onBack } : undefined}
        title={title}
        actions={
          <>
            {actions}
            {onToggleMaximize && <MaximizeButton maximized={!!maximized} onToggle={onToggleMaximize} />}
          </>
        }
        placement={placement ?? 'dock'}
        allowedModes={FILES_RUNGS}
        onPlacement={onPlacement}
        switcherLabel="Files placement"
        {...(onClose ? { onClose, closeTitle: 'Close Files' } : {})}
      />
      {body}
    </div>
  )
}

function useOverlayFocus(ref: RefObject<HTMLDivElement | null>, on: boolean): void {
  useEffect(() => {
    if (!on) return
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ref.current?.querySelector<HTMLElement>('.glance-body')?.focus({ preventScroll: true })
    return () => {
      const now = document.activeElement
      if (prev?.isConnected && (!now || now === document.body)) prev.focus({ preventScroll: true })
    }
  }, [on, ref])
}
