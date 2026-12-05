// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo } from 'react'
import { useStore } from '../../store'
import { filterPoints } from '../../review/tm/timelineScope'
import { TmPointDiff } from '../../review/tm/TmPointDiff'
import type { ReaderPrefs } from '../../review/DiffPane'

export function TimePointReader(): React.JSX.Element {
  const tmPoints = useStore((s) => s.tmPoints)
  const tmScope = useStore((s) => s.tmScope)
  const sel = useStore((s) => s.tmTransport.sel)
  const diffs = useStore((s) => s.tmDiffs)
  const loadTmPointDiff = useStore((s) => s.loadTmPointDiff)
  const tmFile = useStore((s) => s.tmFile)
  const openTmFile = useStore((s) => s.openTmFile)
  const prefs = useReaderPrefs()

  const filtered = useMemo(() => filterPoints(tmPoints, tmScope), [tmPoints, tmScope])
  const selected = filtered[sel]

  const pointId = selected?.pointId
  useEffect(() => {
    if (pointId) loadTmPointDiff(pointId)
  }, [pointId, loadTmPointDiff])

  return (
    <section className="review-diff tm-reader">
      {selected && (
        <TmPointDiff
          point={selected}
          prev={filtered[sel - 1]}
          turn={tmScope.kind === 'session' ? sel + 1 : null}
          diff={diffs[selected.pointId]}
          shownPath={tmFile?.pointId === selected.pointId ? tmFile.path : null}
          onShow={openTmFile}
          prefs={prefs}
        />
      )}
    </section>
  )
}

export function useReaderPrefs(): ReaderPrefs {
  const layout = useStore((s) => s.reviewPrefs.layout)
  const mdView = useStore((s) => s.reviewPrefs.mdView)
  const opts = useStore((s) => s.readerOpts)
  const onLayout = useStore((s) => s.setReviewLayout)
  const onMdView = useStore((s) => s.setReviewMdView)
  const onOpt = useStore((s) => s.toggleReaderOpt)
  return useMemo(() => ({ layout, mdView, opts, onLayout, onMdView, onOpt }), [layout, mdView, opts, onLayout, onMdView, onOpt])
}
