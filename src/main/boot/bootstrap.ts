// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import { join } from 'path'
import { existsSync, renameSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import {
  resolveFlavor,
  productNameFor,
  sharedUserDataDir,
  devUserDataDir,
  seedDevStore
} from './flavor'
import { loadDotenv } from './load-dotenv'
import { registerDemoScheme } from '../file-viewer/demo-protocol'
import { logger } from '../platform/logger'

registerDemoScheme()

const plog = logger('process')
process.on('uncaughtException', (err) => plog.error('uncaughtException', err))
process.on('unhandledRejection', (reason) => plog.error('unhandledRejection', reason))

const flavor = resolveFlavor(app.isPackaged, __APP_FLAVOR__)

app.setName(productNameFor(flavor))

if (!app.commandLine.hasSwitch('user-data-dir')) {
  const appData = app.getPath('appData')
  if (flavor === 'dev') {
    const devData = join(appData, devUserDataDir())
    if (!existsSync(devData)) {
      mkdirSync(devData, { recursive: true })
      const sharedApp = join(appData, sharedUserDataDir(), 'app.json')
      if (existsSync(sharedApp)) {
        try {
          const shared = JSON.parse(readFileSync(sharedApp, 'utf8')) as Record<string, unknown>
          writeFileSync(join(devData, 'app.json'), JSON.stringify(seedDevStore(shared), null, 2))
        } catch {
        }
      }
    }
    app.setPath('userData', devData)
  } else {
    const userData = join(appData, sharedUserDataDir())

    const LEGACY_DIRS = ['ClaudeCoffeeDev', 'Claude Code Coffee', 'claude-code-ui']
    if (!existsSync(userData)) {
      for (const name of LEGACY_DIRS) {
        const legacyPath = join(appData, name)
        if (existsSync(legacyPath)) {
          try {
            renameSync(legacyPath, userData)
          } catch {
          }
          break
        }
      }
    }

    app.setPath('userData', userData)
  }
}

if (!app.requestSingleInstanceLock()) app.exit(0)

const applied = loadDotenv(join(app.getPath('userData'), '.env'))
if (applied.length) console.log(`[bootstrap] .env applied: ${applied.join(', ')}`)
