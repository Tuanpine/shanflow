// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type CodeReviewTarget =
  | { kind: 'uncommitted' }
  | { kind: 'branch'; branch: string; base: string }
  | { kind: 'commit'; sha: string; title?: string | undefined }

export type CodeReviewPriority = 0 | 1 | 2 | 3

export interface CodeReviewFinding {
  id: string
  title: string
  file: string
  line: number
  endLine?: number | undefined
  summary: string
  failure?: string | undefined
  priority?: CodeReviewPriority | undefined
  category?: string | undefined
  unconfirmed?: true | undefined
}

export type CodeReviewOutcome = 'fixed' | 'no_change_needed' | 'skipped'

export interface CodeReviewCall {
  target?: CodeReviewTarget | undefined
  findings?: CodeReviewFinding[] | undefined
  outcomes?: { id: string; outcome: CodeReviewOutcome }[] | undefined
}

export type CodeReviewStatus = 'open' | 'fixing' | 'fixed' | 'no_change_needed' | 'skipped'

export interface CodeReviewItem extends CodeReviewFinding {
  status: CodeReviewStatus
}

export interface CodeReview {
  key: string
  target?: CodeReviewTarget | undefined
  items: CodeReviewItem[]
  updates: string[]
}

export interface CodeReviewOpenFinding {
  title: string
  file: string
  line: number
  priority?: CodeReviewPriority | undefined
}
