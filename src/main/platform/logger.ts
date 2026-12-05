// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import log from 'electron-log/main'

if (process.env.VITEST) {
  log.transports.file.level = false
  log.transports.console.level = false
} else {
  log.transports.file.maxSize = 5 * 1024 * 1024
  log.transports.file.level = 'debug'
  log.transports.console.level = 'debug'

  const FORMAT = '{y}-{m}-{d} {h}:{i}:{s}.{ms} {level}{scope} {text}'
  log.transports.file.format = FORMAT
  log.transports.console.format = FORMAT
}

export type Logger = ReturnType<typeof log.scope>

export const logger = (scope: string): Logger => log.scope(scope)

export default log
