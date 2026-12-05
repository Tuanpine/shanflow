// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from '../../../store'
import { Rewind } from '../../icons'
import { FactDot } from '../../lib/FactDot'
import { receiptText } from './rewind-facts'

export function RewindMark({ item }: { item: Extract<ThreadItem, { role: 'rewound' }> }) {
  const { to, files } = receiptText(item.turn, item.restored)
  return (
    <div className="rewind-mark" role="status">
      <Rewind />
      <span>
        Rewound to <b>{to}</b>
        <FactDot />
        {files}
      </span>
    </div>
  )
}
