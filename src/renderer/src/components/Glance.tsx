// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../store'
import { useGlanceReader } from '../fileviewer/useGlanceReader'
import { trace } from './lib/trace'

const log = trace('glance')

export function Glance(): React.JSX.Element | null {
  const reader = useGlanceReader()
  const path = useStore((s) => s.glance?.path)

  useEffect(() => {
    log(path ? 'open' : 'close', path ? { path } : undefined)
  }, [path])

  return reader
}
