// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../../store'
import { overlayAbove } from '../../../store/surface-ladder'
import { usePopover, type PopoverState } from './usePopover'

export const ladderYield = (): boolean => overlayAbove(useStore.getState())

export function useAppPopover<E extends HTMLElement = HTMLDivElement>(): PopoverState<E> {
  return usePopover<E>({ yieldWhen: ladderYield })
}
