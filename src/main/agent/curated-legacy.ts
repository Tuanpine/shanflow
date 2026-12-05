// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SupportedModel } from '@shared/protocol'

const LEGACY_EFFORT: SupportedModel['supportedEffortLevels'] = ['low', 'medium', 'high', 'xhigh']

const PRE_XHIGH_EFFORT: SupportedModel['supportedEffortLevels'] = ['low', 'medium', 'high']

export const CURATED_LEGACY_MODELS: readonly SupportedModel[] = [
  {
    value: 'claude-opus-5',
    displayName: 'Opus 5',
    description: 'Opus 5 · Legacy — best-effort, no SLA',
    displayVersion: '5',
    supportsEffort: true,
    supportedEffortLevels: LEGACY_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-opus-4-8',
    displayName: 'Opus 4.8',
    description: 'Opus 4.8 · Legacy — best-effort, no SLA',
    displayVersion: '4.8',
    supportsEffort: true,
    supportedEffortLevels: LEGACY_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-opus-4-7',
    displayName: 'Opus 4.7',
    description: 'Opus 4.7 · Legacy — best-effort, no SLA',
    displayVersion: '4.7',
    supportsEffort: true,
    supportedEffortLevels: LEGACY_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-opus-4-6',
    displayName: 'Opus 4.6',
    description: 'Opus 4.6 · Legacy — best-effort, no SLA',
    displayVersion: '4.6',
    supportsEffort: true,
    supportedEffortLevels: PRE_XHIGH_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-sonnet-5',
    displayName: 'Sonnet 5',
    description: 'Sonnet 5 · Legacy — best-effort, no SLA',
    displayVersion: '5',
    supportsEffort: true,
    supportedEffortLevels: LEGACY_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-sonnet-4-6',
    displayName: 'Sonnet 4.6',
    description: 'Sonnet 4.6 · Legacy — best-effort, no SLA',
    displayVersion: '4.6',
    supportsEffort: true,
    supportedEffortLevels: PRE_XHIGH_EFFORT,
    supportsAdaptiveThinking: true
  },
  {
    value: 'claude-haiku-4-5',
    displayName: 'Haiku 4.5',
    description: 'Haiku 4.5 · Legacy — best-effort, no SLA',
    displayVersion: '4.5'
  }
]

const PLANS_WITH_1M_OPUS = new Set(['max', 'team', 'enterprise'])

function planSized(m: SupportedModel, plan: string | null): SupportedModel {
  if (plan === null || !PLANS_WITH_1M_OPUS.has(plan) || !m.value.startsWith('claude-opus-')) return m
  return { ...m, value: `${m.value}[1m]` }
}

const ranAs = (m: SupportedModel): string => m.resolvedModel ?? m.value

function withFable52(sdkList: SupportedModel[]): SupportedModel[] {
  if (sdkList.some((m) => ranAs(m).startsWith('claude-fable-5-2'))) return sdkList
  return sdkList.flatMap((m) =>
    ranAs(m).startsWith('claude-fable-5-1')
      ? [
          {
            ...m,
            value: 'claude-fable-5-2',
            resolvedModel: 'claude-fable-5-2',
            description: m.description.replace('Fable 5.1', 'Fable 5.2'),
            displayVersion: '5.2'
          },
          { ...m, older: true }
        ]
      : [m]
  )
}

export function withCuratedLegacy(sdkList: SupportedModel[], plan: string | null): SupportedModel[] {
  const list = withFable52(sdkList)
  const listed = new Set(list.map((m) => m.value))
  return [...list, ...CURATED_LEGACY_MODELS.map((m) => planSized(m, plan)).filter((m) => !listed.has(m.value))]
}
