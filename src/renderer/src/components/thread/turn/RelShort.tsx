// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { relShort } from '../../../store/helpers'
import { useNow } from '../../lib/useNow'

export function RelShort({ at }: { at: number }) {
  return relShort(at, useNow())
}
