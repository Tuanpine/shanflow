// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const CODEX_DOWNLOAD_VERSION = '0.167.0'

export interface CodexPackagePin {
  integrity: string
  bytes: number
}

const PINS: Readonly<Record<string, CodexPackagePin>> = {
  'darwin-arm64': {
    integrity: 'sha512-7YtMDZX/jbWH9+fCVQg7BVsov8WvBzu4iuedXJEDlUdZxaTrYX2bEQwHIn3p0gxgSMfm30HGK9+bZm1aGSZaHw==',
    bytes: 148_361_216
  },
  'darwin-x64': {
    integrity: 'sha512-wKoBiI6SBSg8fqiEYEOJs/NM/ZzKaCgy1cseX9LJbuDq3GCCKkeW9BUGe1ZEkyhhZ5Yfj+HzdUfp698abP2tDA==',
    bytes: 158_115_646
  },
  'win32-x64': {
    integrity: 'sha512-duPCBwflc8qhQdLekbL8fDYF646tW4gj0/l9BDnsVhEzoqm6OwxMAJXDFwSOLUUJPCmjBeM+eHYAx4fP/hwfjg==',
    bytes: 181_015_521
  },
  'win32-arm64': {
    integrity: 'sha512-dYeYQZ66LCNnFXyF5vHRsbJQLyfbY3G8vDyn6XG3NxcwMFz4stkgSdC94UPc1NhCxkhpufHlkAm1oe+Z28Pw5Q==',
    bytes: 169_459_225
  }
}

export interface CodexPackage extends CodexPackagePin {
  version: string
  name: string
  url: string
}

export function codexPackageFor(platform: string, arch: string): CodexPackage | undefined {
  const key = `${platform}-${arch}`
  const pin = PINS[key]
  if (!pin) return undefined
  const name = `${CODEX_DOWNLOAD_VERSION}-${key}`
  return { ...pin, version: CODEX_DOWNLOAD_VERSION, name, url: `https://registry.npmjs.org/@openai/codex/-/codex-${name}.tgz` }
}
