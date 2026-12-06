// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'

export function useCloseOnReady(ready: boolean, close: () => void): void {
  const [openedReady] = useState(ready)
  useEffect(() => {
    if (ready && !openedReady) close()
  }, [ready, openedReady, close])
}
