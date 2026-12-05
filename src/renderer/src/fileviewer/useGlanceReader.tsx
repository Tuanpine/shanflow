// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../store'
import { overlayAbove } from '../store/surface-ladder'
import { GlanceReader } from './GlanceReader'

export function useGlanceReader(): React.JSX.Element | null {
  const glance = useStore((s) => s.glance)
  const close = useStore((s) => s.closeGlance)
  const promote = useStore((s) => s.promoteGlance)
  const step = useStore((s) => s.glanceStep)
  if (!glance) return null
  return (
    <GlanceReader
      path={glance.path}
      line={glance.line}
      inline={glance.inline}
      diff={glance.diff}
      onWalk={glance.walk && step}
      onOpenWindow={promote}
      placement="popover"
      onClose={close}
      overlayAbove={() => overlayAbove(useStore.getState(), 'glance')}
    />
  )
}
