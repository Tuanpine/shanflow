// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

export const ASKPASS_SCRIPT = `#!/bin/sh
case "$SHANFLOW_ASKPASS_KIND:$1" in
  *:"Bad passphrase"*) : > "$SHANFLOW_ASKPASS_DIR/bad"; exit 1 ;;
  token:Username*) printf '%s\\n' "$SHANFLOW_ASKPASS_USER" ;;
  token:Password*) printf '%s\\n' "$SHANFLOW_ASKPASS_SECRET" ;;
  passphrase:"Enter passphrase for"*) printf '%s\\n' "$SHANFLOW_ASKPASS_SECRET" ;;
  *) exit 1 ;;
esac
`

export type AskpassAnswers = { kind: 'token'; user: string; secret: string } | { kind: 'passphrase'; secret: string }

export async function withAskpass<T>(
  answers: AskpassAnswers,
  run: (env: Record<string, string>) => Promise<T>,
  platform: NodeJS.Platform = process.platform
): Promise<{ value: T; badPassphrase: boolean }> {
  const dir = mkdtempSync(join(tmpdir(), 'shanflow-askpass-'))
  try {
    const script = join(dir, 'askpass.sh')
    writeFileSync(script, ASKPASS_SCRIPT, { mode: 0o700 })
    const env: Record<string, string> = {
      GIT_ASKPASS: script,
      SHANFLOW_ASKPASS_DIR: dir,
      SHANFLOW_ASKPASS_KIND: answers.kind,
      SHANFLOW_ASKPASS_USER: answers.kind === 'token' ? answers.user : '',
      SHANFLOW_ASKPASS_SECRET: answers.secret
    }
    if (platform !== 'win32') {
      Object.assign(env, { SSH_ASKPASS: script, SSH_ASKPASS_REQUIRE: 'force', DISPLAY: process.env.DISPLAY || ':0' })
    }
    const value = await run(env)
    return { value, badPassphrase: existsSync(join(dir, 'bad')) }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
