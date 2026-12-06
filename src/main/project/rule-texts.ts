// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { readFile, readdir } from 'fs/promises'
import { homedir } from 'os'
import { dirname, join } from 'path'
import { projectTranscriptsDir } from '../transcript/location'

const FOLDER_FILES = ['CLAUDE.md', 'CLAUDE.local.md', join('.claude', 'CLAUDE.md'), 'AGENTS.md', 'GEMINI.md']
const MAX_FILE_BYTES = 256 * 1024

async function text(path: string): Promise<string[]> {
  try {
    const body = await readFile(path, 'utf8')
    return body.length <= MAX_FILE_BYTES ? [body] : []
  } catch {
    return []
  }
}

async function markdownIn(dir: string): Promise<string[]> {
  try {
    const names = (await readdir(dir)).filter((n) => n.endsWith('.md'))
    return (await Promise.all(names.map((n) => text(join(dir, n))))).flat()
  } catch {
    return []
  }
}

function folderChain(cwd: string): string[] {
  const chain: string[] = []
  for (let dir = cwd; ; dir = dirname(dir)) {
    chain.push(dir)
    if (dirname(dir) === dir) return chain
  }
}

export async function readRuleTexts(cwd: string): Promise<string[]> {
  const home = homedir()
  const paths = [
    ...folderChain(cwd).flatMap((dir) => FOLDER_FILES.map((f) => join(dir, f))),
    join(home, '.claude', 'CLAUDE.md'),
    join(home, '.codex', 'AGENTS.md')
  ]
  const dirs = [join(cwd, '.claude', 'rules'), join(home, '.claude', 'rules'), join(projectTranscriptsDir(cwd), 'memory')]
  const [files, folders] = await Promise.all([Promise.all(paths.map(text)), Promise.all(dirs.map(markdownIn))])
  return [...files.flat(), ...folders.flat()]
}
