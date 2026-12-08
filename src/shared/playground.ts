// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function shanflowHomePath(home: string, platform: string): string {
  return [home, 'ShanFlow'].join(platform === 'win32' ? '\\' : '/')
}

export function playgroundPath(home: string, platform: string): string {
  return [shanflowHomePath(home, platform), 'Playground'].join(platform === 'win32' ? '\\' : '/')
}
