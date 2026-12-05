// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HandlerContext, HandlersFor } from '../handler-context'

export function providerHandlers(
  ctx: HandlerContext
): HandlersFor<'listProviders' | 'setProviderKey' | 'clearProviderKey' | 'saveProviderSettings'> {
  return {
    listProviders: () => ctx.providers.status(),
    setProviderKey: (provider, key: string) => ctx.providers.setKey(provider, key),
    clearProviderKey: (provider) => ctx.providers.clearKey(provider),
    saveProviderSettings: (provider, patch) => ctx.providers.saveProviderSettings(provider, patch)
  }
}
