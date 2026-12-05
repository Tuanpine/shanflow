// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const CEILING_STOPS = [300_000, 400_000, 500_000, 600_000, 700_000, 800_000, 900_000, 1_000_000]

export const fmtCeiling = (n: number): string =>
  n >= 1_000_000 ? `${n / 1_000_000}M` : `${Math.round(n / 1000)}k`
