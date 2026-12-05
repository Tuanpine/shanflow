// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StateCreator, StoreApi } from 'zustand'
import type { AgentEvent } from '@shared/protocol'
import type { State } from '../types'

export type Slice<T> = StateCreator<State, [], [], T>

export type StoreSet = StoreApi<State>['setState']
export type StoreGet = StoreApi<State>['getState']

export type EventOf<K extends AgentEvent['type']> = Extract<AgentEvent, { type: K }>

export type EventHandlers<K extends AgentEvent['type']> = {
  [T in K]: (set: StoreSet, get: StoreGet, e: EventOf<T>) => void
}
