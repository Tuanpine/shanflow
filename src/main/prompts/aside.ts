// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AsideExchange, AsideKind, AsideQuestion } from '@shared/protocol'
import asideYaml from './aside.yaml'
import { definePromptFile } from './loader'

const P = definePromptFile(asideYaml, 'aside')

export type AsideVoice = 'native' | 'fork' | 'codex'

const INSTRUCTION: Record<AsideVoice, string> = {
  native: 'instruction-native',
  fork: 'instruction-fork',
  codex: 'instruction-codex'
}

export const ASIDE_NEEDS_LOOKUP = '<needs-lookup/>'

const asQuote = (text: string): string => text.replace(/^/gm, '> ')

const instruction = (voice: AsideVoice, simple: boolean | undefined): string =>
  P.render(INSTRUCTION[voice], { style: simple ? P.render('style-simple') : '' }).trimEnd()

function seed(rules: string, question: string, ref?: string, kind?: AsideKind): string {
  if (kind === 'digest') {
    return [ref ? asQuote(ref) : '', P.render('instruction-digest')].filter(Boolean).join('\n\n')
  }
  return [rules, ref ? P.render('ref-block', { ref }) : '', P.render('question-line', { question })]
    .filter(Boolean)
    .join('\n\n')
}

export const asideSeedBtw = (voice: AsideVoice, question: string, ref?: string, kind?: AsideKind): string =>
  seed(instruction(voice, false), question, ref, kind)

export interface SideQuestion {
  question: string
  history: AsideExchange[]
}

export function asideSideQuestion(ask: AsideQuestion, voice: AsideVoice): SideQuestion {
  const rules = instruction(voice, ask.simple)
  const [opening, ...followUps] = ask.history ?? []
  if (!opening) return { question: seed(rules, ask.question, ask.ref, ask.kind), history: [] }
  return {
    question: seed(rules, ask.question),
    history: [
      { ...opening, question: seed(rules, opening.question, ask.ref, ask.kind) },
      ...followUps.map((x) => ({ ...x, question: seed(rules, x.question) }))
    ]
  }
}

export function cleanAside(text: string): string | null {
  const stripped = text
    .trim()
    .replace(/^\s*(answer|explanation):\s*/i, '')
    .trim()
  return stripped ? stripped : null
}

export const ASIDE_SIDE_BOUNDARY = P.render('side-boundary')

export const ASIDE_TOOL_DENIED = P.render('side-tool-denied')

export const asideOutsideDenied = (path: string): string => P.render('side-outside-denied', { path })

export const asideWebDeclined = (source: string): string => P.render('side-web-declined', { source })

export function asideForkMessage(ask: AsideQuestion, opening: boolean): string {
  const { question, history } = asideSideQuestion(ask, 'fork')
  if (!opening) return question
  const exchanges = history.map((x) => P.render('side-exchange', { question: x.question, response: x.response }))
  return [
    P.render('side-reminder', { boundary: ASIDE_SIDE_BOUNDARY }),
    exchanges.length ? P.render('side-history', { exchanges: exchanges.join('\n\n') }) : '',
    question
  ]
    .filter(Boolean)
    .join('\n\n')
}
