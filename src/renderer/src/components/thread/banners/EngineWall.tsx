// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import { useStore } from '../../../store'
import { codexKeyTurnedDown, liveSignInCard, signInCardKind } from '../../../store/sign-in-state'
import { BUTTON, KEY_REJECTED_BANNER, USE_ANOTHER_KEY, bannerFor, type EngineBanner } from '../../engines/engine-copy'
import { EngineCopy, useCheckAgain, useEngineRecheck } from '../../newsession/EngineNotice'
import { ComposeBanner, type BannerAction } from './ComposeBanner'

const signsIn = (banner: EngineBanner): boolean => banner.action === 'signIn' || banner.action === 'newKey'

export function EngineWall({ sessionId }: { sessionId: string }) {
  const auth = useStore((s) => s.engineAuth.codex)
  const keyRejected = useStore(codexKeyTurnedDown)
  const cardStands = useStore((s) => liveSignInCard(s.threads[sessionId], (m) => signInCardKind('codex', m, s) !== null) !== null)
  const loadEngineAuth = useStore((s) => s.loadEngineAuth)
  const act = useWallAction()
  useEffect(() => {
    void loadEngineAuth()
  }, [loadEngineAuth])
  useEngineRecheck(true)
  const banner = keyRejected ? KEY_REJECTED_BANNER : auth && bannerFor(auth)
  if (!banner || (cardStands && signsIn(banner))) return null
  return <ComposeBanner tone="warn" word={banner.word} message={<EngineCopy text={banner.message} />} action={act(banner.action)} />
}

function useWallAction(): (action: EngineBanner['action']) => BannerAction {
  const checking = useStore((s) => s.engineChecking)
  const openSettings = useStore((s) => s.openSettings)
  const openSignIn = useStore((s) => s.openSignIn)
  const checkAgain = useCheckAgain()
  return (action) => {
    switch (action) {
      case 'settings':
        return { label: BUTTON.settings, onClick: () => openSettings('codex') }
      case 'check':
        return { label: checking ? BUTTON.checking : BUTTON.check, onClick: checkAgain }
      case 'signIn':
        return { label: 'Sign in', onClick: () => openSignIn('thread', { engine: 'codex' }) }
      case 'newKey':
        return { label: USE_ANOTHER_KEY, onClick: () => openSignIn('thread', { engine: 'codex', tab: 'apiKey' }) }
    }
  }
}
