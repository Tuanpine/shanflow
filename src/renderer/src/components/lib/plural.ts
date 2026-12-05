// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`
