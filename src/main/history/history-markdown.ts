// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem, HistoryPage } from '@shared/protocol'

type Last = 'user' | 'answer' | 'tool' | null

export function historyMarkdown(title: string, engineName: string, page: HistoryPage): string {
  const out: string[] = [`# ${title}`]
  if (page.droppedItems) out.push(`_${page.droppedItems} earlier items not included._`)
  let last: Last = null
  for (const it of page.items) {
    const text = itemText(it)
    if (text === null) continue
    const now: Last = it.kind === 'user' ? 'user' : it.kind === 'action' ? 'tool' : 'answer'
    if (now === 'user') out.push('### You')
    else if (last !== 'answer' && last !== 'tool') out.push(`### ${engineName}`)
    if (now === 'tool' && last === 'tool') out[out.length - 1] += `\n${text}`
    else out.push(text)
    last = now
  }
  return out.join('\n\n') + '\n'
}

function itemText(it: HistoryItem): string | null {
  if (it.kind === 'user') return it.text
  if (it.kind === 'assistant') return it.compact ? null : it.text
  if (it.kind === 'notice') return it.notice.kind === 'failed' ? `**Error:** ${it.notice.message}` : null
  if (it.kind !== 'action' || it.card.parentId) return null
  const { name, subtitle, resultLabel } = it.card
  return `- ${name}${subtitle ? ` \`${subtitle}\`` : ''}${resultLabel ? ` · ${resultLabel}` : ''}`
}
