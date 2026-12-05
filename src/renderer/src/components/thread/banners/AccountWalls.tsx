// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { isCodexSession } from '@shared/codex'
import { useStore } from '../../../store'
import { claudeSignedOut, liveSignInCard } from '../../../store/sign-in-state'
import { SIGNED_OUT_BANNER } from '../../engines/engine-copy'
import { ComposeBanner } from './ComposeBanner'
import { EngineWall } from './EngineWall'

export function AccountWalls({ sessionId }: { sessionId: string }) {
  const signedOut = useStore((s) => claudeSignedOut(s) && liveSignInCard(s.threads[sessionId]) === null)
  const codex = useStore((s) => s.sessions.some((x) => x.id === sessionId && isCodexSession(x)))
  const notices = useStore((s) => s.noticeBanners[sessionId])
  const dismissNotice = useStore((s) => s.dismissNotice)
  const openSignIn = useStore((s) => s.openSignIn)

  return (
    <>
      {codex && <EngineWall sessionId={sessionId} />}
      {signedOut && !codex && (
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
