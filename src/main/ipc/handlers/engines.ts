// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { dialog } from 'electron'
import { codexThreadId, isCodexSession } from '@shared/codex'
import { homedir } from 'os'
import {
  AGY_SIGN_IN_TERMINAL,
  CLAUDE_SIGN_IN_TERMINAL,
  type AgyTerminalRun,
  type EngineAuth,
  type OpenTerminalResult
} from '@shared/protocol'
import { limitFeed, requireExternalEngine } from '../../ports'
import { fetchClaudeChangelog } from '../../engine/claude-changelog'
import { logger } from '../../platform/logger'
import type { HandlerContext, HandlersFor } from '../handler-context'
import { pluginHandlers, type PluginCommand } from './plugins'

type EngineCommand =
  | 'getEngineAuth'
  | 'getClaudeAuth'
  | 'getClaudeSignIn'
  | 'startClaudeConsoleSignIn'
  | 'claudeSignInLink'
  | 'submitClaudeSignInCode'
  | 'cancelClaudeSignIn'
  | 'startClaudeSignInTerminal'
  | 'signInTerminalLink'
  | 'claudeCodeFound'
  | 'startCodexSignIn'
  | 'codexSignInEnd'
  | 'cancelCodexSignIn'
  | 'cancelEngineDownload'
  | 'chooseEngineBinary'
  | 'clearEngineBinary'
  | 'downloadEngine'
  | 'startAgySignInTerminal'
  | 'getEngineLimits'
  | 'getEngineLimitHistory'
  | 'approveAutoDenial'
  | 'getClaudeReleaseNotes'

const elog = logger('ipc/engines')
const SIGN_IN_TERMINAL = new RegExp(`^(${CLAUDE_SIGN_IN_TERMINAL}|${AGY_SIGN_IN_TERMINAL})-`)

function rootThreadId(ctx: HandlerContext, sessionId: string): string | undefined {
  const session = ctx.sessionStore.getSession(sessionId)
  if (!session?.agentSessionId || !isCodexSession(session)) return undefined
  return codexThreadId(session.agentSessionId)
}

function setBinary(ctx: HandlerContext, codexBinaryPath: string | undefined): Promise<EngineAuth> {
  ctx.settingsStore.saveSettings({ codexBinaryPath })
  elog.info(codexBinaryPath === undefined ? 'codex binary: automatic' : 'codex binary: chosen in Settings')
  return ctx.codexEngine.binaryChanged()
}

function agySignInTerminal(ctx: HandlerContext, grid: { cols: number; rows: number }, run: AgyTerminalRun | undefined): OpenTerminalResult {
  const command = requireExternalEngine(ctx, 'antigravity').signInCommand?.(run)
  if (!command) return { unavailable: true, reason: 'spawn-failed' }
  return ctx.terminalManager.runCommand(AGY_SIGN_IN_TERMINAL, command.cwd ?? homedir(), grid, { command })
}

export function engineHandlers(ctx: HandlerContext): HandlersFor<EngineCommand | PluginCommand> {
  return {
    ...pluginHandlers(ctx),
    getEngineAuth: (engine, recheck) => requireExternalEngine(ctx, engine).auth(recheck),
    getClaudeAuth: () => ctx.claudeAuth(),
    getClaudeSignIn: () => ctx.claudeSignIn.status(),
    startClaudeConsoleSignIn: () => ctx.claudeSignIn.startConsole(),
    claudeSignInLink: async () => ctx.claudeSignIn.link(),
    submitClaudeSignInCode: async (code) => ctx.claudeSignIn.submitCode(code),
    cancelClaudeSignIn: async () => ctx.claudeSignIn.cancel(),
    startClaudeSignInTerminal: async (grid) =>
      ctx.terminalManager.runCommand(CLAUDE_SIGN_IN_TERMINAL, homedir(), grid, {
        command: ctx.claudeSignIn.terminalCommand(),
        onEnd: (end) => ctx.claudeSignIn.terminalEnded(end)
      }),
    signInTerminalLink: async (terminalId) => (SIGN_IN_TERMINAL.test(terminalId) ? ctx.terminalManager.lastLink(terminalId) : null),
    claudeCodeFound: async () => ctx.claudeSignIn.claudeCodeFound(),
    startCodexSignIn: (start) => ctx.codexEngine.signIn.start(start),
    codexSignInEnd: () => ctx.codexEngine.signIn.ended(),
    cancelCodexSignIn: () => ctx.codexEngine.signIn.cancel(),
    getClaudeReleaseNotes: fetchClaudeChangelog,
    chooseEngineBinary: async () => {
      const picked = await dialog.showOpenDialog(ctx.getMainWindow()!, {
        properties: ['openFile', 'showHiddenFiles'],
        title: 'Choose the Codex CLI'
      })
      const path = picked.filePaths[0]
      return picked.canceled || !path ? ctx.codexEngine.auth() : setBinary(ctx, path)
    },
    clearEngineBinary: () => setBinary(ctx, undefined),
    downloadEngine: (engine) => {
      const port = requireExternalEngine(ctx, engine)
      return port.install ? port.install() : port.auth()
    },
    cancelEngineDownload: async (engine) => requireExternalEngine(ctx, engine).cancelInstall?.(),
    startAgySignInTerminal: async (grid, run) => agySignInTerminal(ctx, grid, run),
    getEngineLimits: async (engine) => (await limitFeed(ctx, engine)?.limits()) ?? null,
    getEngineLimitHistory: () => ctx.codexEngine.limitHistory(),
    approveAutoDenial: async (sessionId, denialId) => {
      const threadId = rootThreadId(ctx, sessionId)
      return threadId === undefined ? 'unavailable' : ctx.codexEngine.approveDeniedAction(denialId, threadId)
    }
  }
}
