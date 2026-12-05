// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
declare module 'jsdom' {
  export class JSDOM {
    public constructor(html?: string)
    public readonly window: { readonly document: unknown }
  }
}
