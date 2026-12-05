// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function playgroundPath(home: string, platform: string): string {
  const sep = platform === 'win32' ? '\\' : '/'
  return [home, 'ShanFlow', 'Playground'].join(sep)
}
