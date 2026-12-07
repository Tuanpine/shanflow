// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
declare const __APP_FLAVOR__: string
declare const __RELEASE_CHANNEL__: string
declare const __BUILD_DATE__: string
declare const __API_URL__: string
declare const __UPDATE_FEED_URL__: string
declare const __UPDATE_PUBLIC_KEY__: string

declare module '*.yaml' {
  const data: unknown
  export default data
}
