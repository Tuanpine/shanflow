// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { BrowserPage } from '@shared/protocol'
import { AddressRow } from './AddressRow'
import { AgentCursorOverlay } from './AgentCursorOverlay'
import { AnnotateLayer } from './annotate/AnnotateLayer'
import { ControlRow } from './ControlRow'
import { DownloadCard } from './DownloadCard'
import { FindBar } from './FindBar'
import { PageStates } from './PageStates'
import { registerBrowserSlot } from './browserSlot'
import { layoutRect } from '../../fontScale'
import type { Size } from './hostLayout'

export function PageView({ page, sessionId }: { page: BrowserPage | null; sessionId: string }): React.JSX.Element {
  const slotRef = useRef<HTMLDivElement>(null)
  const slot = useSlotSize(slotRef)
  const pageId = page?.id
  useEffect(() => {
    if (!pageId || !slotRef.current) return
    return registerBrowserSlot(pageId, slotRef.current)
  }, [pageId])
  return (
    <section className="bw-page" aria-label="Page">
      {page && <AddressRow page={page} slot={slot} />}
      {page && <ControlRow page={page} />}
      <div className="bw-view" ref={slotRef}>
        <PageStates page={page} sessionId={sessionId} />
        {page && <AnnotateLayer key={`an-${page.id}`} page={page} slot={slot} />}
        {page && <AgentCursorOverlay key={page.id} page={page} slot={slot} />}
        {page && <FindBar page={page} slot={slot} />}
        {page && <DownloadCard page={page} />}
      </div>
    </section>
  )
}

function useSlotSize(ref: React.RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = (): void => {
      const { width, height } = layoutRect(el)
      setSize((was) => (was?.width === width && was.height === height ? was : { width, height }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return size
}
