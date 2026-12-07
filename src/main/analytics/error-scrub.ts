// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ANALYTICS_POLICY } from './usage-policy'

export interface ScrubIdentity {
  home: string
  user: string
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const EXTENSIONS =
  'md|txt|rtf|ts|tsx|js|jsx|mjs|cjs|json|py|java|kt|go|rs|rb|php|c|cc|cpp|h|hpp|cs|swift|gradle|xml|ya?ml|toml|sql|tf|sh|env|' +
  'pem|key|csv|xlsx?|docx?|pptx?|pdf|png|jpe?g|gif|svg|html?|css|scss|lock|log|ini|conf|cfg|plist|zip|ipynb|vue|svelte|dart|lua'
const IN_PATH = String.raw`(?:[^\n'"${'`'}()<>,;:]|:(?=[\\/]))*`

const MODEL = /^(?:claude|opus|sonnet|haiku|fable|gpt|codex|gemini|o\d)[\w.:-]{0,60}$/i
const quoted = (q: string): string => (MODEL.test(q.slice(1, -1)) ? q : '"…"')

const RULES: readonly (readonly [RegExp, string | ((m: string) => string)])[] = [
  [/(Command failed: \S+)[^\n]*/g, '$1 …'],
  [/data:[\w/+.-]+;base64,[A-Za-z0-9+/=]+/g, 'data:…'],
  [/(?:file:\/\/)?(?:[^\s()]*[\\/])?out[\\/]((?:main|renderer|preload)[\\/][\w./-]*\.js(?::\d+)*)/g, '<app>/$1'],
  [/file:\/\//g, ''],
  [/\b((?!file)[a-z][\w+.-]*):\/\/(?:[^/@\s]*@)?([^/\s'"()<>@]+)[^\s'"()<>]*/gi, '$1://$2/…'],
  [new RegExp(String.raw`~[\\/]${IN_PATH}|\b[A-Za-z]:[\\/]${IN_PATH}|(?<![\w.:>/\\-])[\\/][^\s'"${'`'}()<>,;:]+[\\/]${IN_PATH}`, 'g'), '<path>'],
  [/(?<![>/\\\w.-])[\w.-]+(?:[\\/][\w.-]+)+\.\w{1,8}\b/g, '<path>'],
  [new RegExp(String.raw`(?<![\w.<>/\\-])[\w-]+(?:\.[\w-]+)*\.(?:${EXTENSIONS})\b`, 'gi'), '<file>'],
  [/[\w.%+-]+@[\w-]+(?:\.[\w-]+)*/g, '<email>'],
  [/\b(?:sk-[\w-]{10,}|gh[pousr]_\w{16,}|glpat-[\w-]{10,}|xox[abprs]-[\w-]{10,}|AKIA[0-9A-Z]{16})/g, '<secret>'],
  [/\b(bearer|basic)\s+\S+/gi, '$1 <secret>'],
  [/\b(api[_-]?key|token|password|passwd|passphrase|secret|auth)(\s*(?:[=:]|is)\s*)\S+/gi, '$1$2<secret>'],
  [/"([\w.-]{1,40})"(?=\s*:)/g, '\u0001$1\u0001'],
  [/"(?:[^"\\\n]|\\.)*"|'[^'\n]*'|`[^`\n]*`|“[^”\n]*”|‘[^’\n]*’/g, quoted],
  [/\u0001([\w.-]+)\u0001/g, '"$1"'],
  [/\b[0-9a-f]{8}(?:-?[0-9a-f]{4}){3}-?[0-9a-f]{12}\b|\b(?=[0-9a-f]*[a-f])[0-9a-f]{8,}\b/gi, '<id>'],
  [/[A-Za-z0-9+/_=-]{40,}/g, '<data>']
]

const FAILED_TURN = /\bturn failed \(/
const ERROR_CODE = /"(type|code)"(\s*:\s*)"([a-z][a-z0-9_]{2,40})"/g
const ERROR_TEXT = /"(message|detail)"(\s*:\s*)"((?:[^"\\\n]|\\.)*)"/g

export function scrubLogText(text: string, who: ScrubIdentity): string {
  return scrub(text, who, FAILED_TURN.test(text))
}

function scrub(text: string, who: ScrubIdentity, errorWords: boolean): string {
  let out = text.slice(0, ANALYTICS_POLICY.errorTextMax * 2)
  if (who.home.length > 1) out = out.split(who.home).join('~')
  const kept: string[] = []
  const keep = (part: string): string => `\u0002${kept.push(part) - 1}\u0002`
  if (errorWords)
    out = out
      .replace(ERROR_CODE, (_m, key: string, sep: string, code: string) => keep(`"${key}"${sep}"${code}"`))
      .replace(ERROR_TEXT, (_m, key: string, sep: string, inner: string) =>
        keep(`"${key}"${sep}"${scrub(inner.replace(/\\(["\\])/g, '$1'), who, true)}"`)
      )
  for (const [pattern, to] of RULES) out = typeof to === 'string' ? out.replace(pattern, to) : out.replace(pattern, to)
  if (who.user.length > 2) out = out.replace(new RegExp(`\\b${escape(who.user)}\\b`, 'gi'), '<user>')
  out = out.replace(/\u0002(\d+)\u0002/g, (_m, i: string) => kept[Number(i)] ?? '')
  return out.length > ANALYTICS_POLICY.errorTextMax ? `${out.slice(0, ANALYTICS_POLICY.errorTextMax)}…` : out
}

const STACK_FRAMES = 8

export function reportText(data: readonly unknown[]): string {
  const [first, ...rest] = data
  const head = first instanceof Error ? (first.stack ?? first.message) : String(first)
  const error = rest.find((a): a is Error => a instanceof Error)
  const stack = error ? `\n${(error.stack ?? error.message).split('\n').slice(0, STACK_FRAMES + 1).join('\n')}` : ''
  return `${head}${stack}`
}
