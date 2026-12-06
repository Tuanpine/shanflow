// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isExternalEngine } from '@shared/engines'
import { useStore } from '../../../store'
import { sessionEngineOf } from '../../../store/context-window'
import { claudeSignedOut, liveSignInCard } from '../../../store/sign-in-state'
import { SIGNED_OUT_BANNER } from '../../engines/engine-copy'
import { ComposeBanner } from './ComposeBanner'
import { EngineWall } from './EngineWall'

export function AccountWalls({ sessionId }: { sessionId: string }) {
  const signedOut = useStore((s) => claudeSignedOut(s) && liveSignInCard(s.threads[sessionId]) === null)
  const engine = useStore((s) => sessionEngineOf(s, sessionId))
  const notices = useStore((s) => s.noticeBanners[sessionId])
  const dismissNotice = useStore((s) => s.dismissNotice)
  const openSignIn = useStore((s) => s.openSignIn)

  return (
    <>
      {isExternalEngine(engine) && <EngineWall sessionId={sessionId} engine={engine} />}
      {signedOut && engine === 'claude' && (
        <ComposeBanner
          tone="warn"
          word={SIGNED_OUT_BANNER.word}
          message={SIGNED_OUT_BANNER.message}
          action={{ label: 'Sign in', onClick: () => openSignIn('thread') }}
        />
      )}
      {(notices ?? []).map((n) => (
        <ComposeBanner
          key={n.key}
          tone="warn"
          word="Notice"
          message={n.text}
          onDismiss={() => dismissNotice(sessionId, n.key)}
        />
      ))}
    </>
  )
}
