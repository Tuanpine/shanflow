// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DangerKind } from '@shared/protocol'

const START = String.raw`(?:^|[;&|({\n\`]|\$\(|(?<![\w.-])(?:sh|bash|zsh)\s+-l?c\s+["']?)\s*`
const OPTS = String.raw`(?:\s+-\S+(?:\s+[^-\s;&|]\S*)?)*`
const LEAD = String.raw`(?:\w+=\S*\s+|(?:sudo|doas|env|nohup|time|nice|exec|command|xargs|if|then|else|elif|do|while|until|!)${OPTS}\s+|(?:timeout|ssh)${OPTS}\s+\S+\s+["']?|eval\s+["']?)*`
const END = String.raw`(?=\s|$|[;&|)\`"'])`
const REST = String.raw`[^;&|\n]*`
const GIT = String.raw`(?:\s+(?:-[Cc]\s+\S+|--\S+))*\s+`
const PIPE = String.raw`[^;&\n]*?(?<!\|)\|(?!\|)\s*`

const at = (words: string, after = ''): RegExp => new RegExp(`${START}${LEAD}\\\\?(?:\\S*/)?(?:${words})${END}${after}`)

const FETCH = at('curl|wget')

const DISCARDS = String.raw`(?:reset\b${REST}\s--hard\b|clean\b${REST}\s(?:-[a-zA-Z]*f|--force\b)|checkout\b(?:${REST}\s--(?=\s|$)|\s+\.(?=\s|$))|restore\b(?!${REST}\s(?:--staged|-S)\b)|restore\b${REST}\s(?:--worktree|-W)\b)`
const FORCE_PUSH = String.raw`push\b${REST}\s(?:--force(?:-with-lease|-if-includes)?\b|--mirror\b|--delete\b|-[a-zA-Z]*[fd]|\+\S|:\S)`
const METHOD = String.raw`(?:-X\s*|--request[=\s]\s*|--method[=\s]\s*)['"]?(?:POST|PUT|DELETE|PATCH|post|put|delete|patch)\b`
const BODY = String.raw`(?:-d|--data\S*|-F|--form|-T|--upload-file|--post-data|--post-file)\b`

const SHELL_RULES: ReadonlyArray<readonly [RegExp, DangerKind]> = [
  [at(String.raw`dd|mkfs(?:\.\w+)?`), 'overwrites-disk'],
  [at('curl|wget', `${PIPE}${LEAD}(?:\\S*/)?(?:sh|bash|zsh)${END}`), 'runs-downloaded-code'],
  [at('rm|rmdir'), 'deletes-files'],
  [at('find', String.raw`${REST}\s(?:-delete\b|-exec(?:dir)?\s+(?:\S*/)?rm\b)`), 'deletes-files'],
  [at('git', String.raw`${GIT}rm\b`), 'deletes-files'],
  [at('git', `${GIT}${DISCARDS}`), 'discards-work'],
  [at('git', `${GIT}${FORCE_PUSH}`), 'rewrites-history'],
  [at('npm', String.raw`\s+publish\b`), 'publishes-package'],
  [at('curl|wget', String.raw`${REST}\s${METHOD}`), 'changes-server-data'],
  [at('curl|wget', String.raw`${REST}\s${BODY}`), 'changes-server-data'],
  [at('kill'), 'stops-processes'],
  [at('chmod', String.raw`${REST}\s(?:-[a-zA-Z]*R[a-zA-Z]*|--recursive)\b`), 'changes-permissions'],
  [at('sudo|doas'), 'runs-as-root'],
  [FETCH, 'egress']
]

const flatten = (command: string): string => command.replace(/\\\r?\n/g, ' ')

export function shellDanger(command: string): DangerKind | undefined {
  const flat = flatten(command)
  return SHELL_RULES.find(([rule]) => rule.test(flat))?.[1]
}

const commandOf = (input: Record<string, unknown>): string => (typeof input.command === 'string' ? input.command : '')

const DESIGN_WRITES: ReadonlySet<unknown> = new Set(['write_files', 'delete_files', 'create_project'])

export function toolDanger(toolName: string, input: Record<string, unknown>): DangerKind | undefined {
  switch (toolName) {
    case 'Bash':
      return shellDanger(commandOf(input))
    case 'WebFetch':
    case 'WebSearch':
      return 'egress'
    case 'RemoteTrigger':
      return input.action === 'run' || input.action === 'create' ? 'runs-remote-trigger' : undefined
    case 'DesignSync':
      return DESIGN_WRITES.has(input.method) ? 'changes-design-project' : undefined
    default:
      return undefined
  }
}

export const needsConfirm = (danger: DangerKind | undefined): boolean => danger !== undefined && danger !== 'egress'

export const isDestructive = (toolName: string, input: Record<string, unknown>): boolean =>
  needsConfirm(toolDanger(toolName, input))

const EGRESS_TOOLS = new Set(['WebFetch', 'WebSearch', 'PushNotification', 'RemoteTrigger', 'DesignSync'])

export const isShellEgress = (command: string): boolean => FETCH.test(flatten(command))

export function isEgress(toolName: string, input: Record<string, unknown>): boolean {
  if (EGRESS_TOOLS.has(toolName)) return true
  if (toolName === 'Artifact') return input.action !== 'list'
  return toolName === 'Bash' && isShellEgress(commandOf(input))
}
