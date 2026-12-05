// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ModelId, SupportedModel } from '@shared/protocol'
import { DEFAULT_MODEL, modelLabelFromRaw } from '@shared/protocol'
import { CODEX_DEFAULT_MODEL, codexWireModel, isCodexModel } from '@shared/codex'

function versionFromDescription(description: string): string | null {
  const sep = description.indexOf('·')
  if (sep < 0) return null
  return description.slice(0, sep).trim().replace(/\s*with 1M context/i, ' 1M')
}

const looksLikeVersion = (s: string | null): s is string => !!s && /\d/.test(s)

export function defaultTarget(models: SupportedModel[]): SupportedModel | undefined {
  const entry = models.find((m) => m.value === DEFAULT_MODEL)
  const rows = models.filter((m) => m !== entry && !isCodexModel(m.value))
  const resolved = entry?.resolvedModel
  const version = entry ? versionFromDescription(entry.description) : null
  return (
    (resolved ? rows.find((m) => m.value === resolved || m.resolvedModel === resolved) : undefined) ??
    rows.find((m) => /·[^·]*\bthe default\b/i.test(m.description)) ??
    (looksLikeVersion(version) ? rows.find((m) => versionFromDescription(m.description) === version) : undefined)
  )
}

function codexDefaultTarget(models: SupportedModel[]): SupportedModel | undefined {
  const resolved = models.find((m) => m.value === CODEX_DEFAULT_MODEL)?.resolvedModel
  return resolved ? models.find((m) => m.value === resolved) : undefined
}

export function listedModel(v: ModelId, models: SupportedModel[]): ModelId {
  if (v === DEFAULT_MODEL) return defaultTarget(models)?.value ?? v
  if (v === CODEX_DEFAULT_MODEL) return codexDefaultTarget(models)?.value ?? v
  return v
}

export function modelName(v: ModelId, models: SupportedModel[]): string {
  const listed = listedModel(v, models)
  return models.find((m) => m.value === listed)?.displayName ?? modelLabelFromRaw(v)
}

const unlistedLabel = (v: ModelId): string =>
  isCodexModel(v) ? (codexWireModel(v) ?? 'Default') : modelLabelFromRaw(v)

export function modelShortLabel(v: ModelId, models: SupportedModel[]): string {
  const listed = listedModel(v, models)
  const m = models.find((mm) => mm.value === listed)
  if (!m) return unlistedLabel(v)
  if (listed === DEFAULT_MODEL || /default/i.test(m.displayName)) {
    const version = versionFromDescription(m.description)
    return looksLikeVersion(version) ? `Default (${version})` : m.displayName
  }
  return versionFromDescription(m.description) ?? m.displayName
}

export function modelFactLabel(v: ModelId, models: SupportedModel[]): string | undefined {
  if (models.some((m) => m.value === v)) return modelShortLabel(v, models)
  const label = modelLabelFromRaw(v)
  return label === v ? undefined : label
}
