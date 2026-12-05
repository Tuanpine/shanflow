// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type DiagramCheck =
  | { status: 'valid'; diagramType: string }
  | { status: 'invalid'; message: string; line?: number | undefined }
  | { status: 'unchecked'; reason: string }

export interface DiagramValidator {
  check(code: string): Promise<DiagramCheck>
}
