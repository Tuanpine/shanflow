// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Point } from '../../ports'
import { browserNote } from '../errors'
import { RefBook } from './ax-format'
import type { Frame } from './frames'

export interface LoadWatch {
  refused: string | undefined
}

export interface PageMemo {
  navSeq: number
  docSeq: number
  own: boolean
  refs: RefBook
  world: number | undefined
  frame: Frame | undefined
  point: Point | undefined
  loading: LoadWatch | undefined
  failure: string | undefined
  notes: string[]
}

export class PageMemory {
  private readonly pages = new Map<string, PageMemo>()

  public of(pageId: string): PageMemo {
    let memo = this.pages.get(pageId)
    if (!memo) {
      memo = freshMemo()
      this.pages.set(pageId, memo)
    }
    return memo
  }

  public owns(pageId: string): boolean {
    return this.pages.get(pageId)?.own ?? false
  }

  public navigated(pageId: string, sameDocument: boolean, own = false): void {
    const memo = this.of(pageId)
    memo.navSeq++
    if (sameDocument) return
    memo.docSeq++
    memo.own = own
    memo.refs = new RefBook()
    memo.world = undefined
  }

  public refused(pageId: string, url: string): void {
    const memo = this.of(pageId)
    if (memo.loading) memo.loading.refused = url
    else this.note(pageId, browserNote.blocked(pageId, url))
  }

  public note(pageId: string, line: string): void {
    const notes = this.of(pageId).notes
    if (!notes.includes(line)) notes.push(line)
  }

  public takeNotes(pageId: string): string[] {
    const memo = this.pages.get(pageId)
    if (!memo) return []
    const notes = memo.notes
    memo.notes = []
    return notes
  }

  public detached(pageId: string): void {
    const memo = this.pages.get(pageId)
    if (!memo) return
    memo.world = undefined
    memo.loading = undefined
    memo.own = false
    memo.notes = []
  }

  public forget(pageId: string): void {
    this.pages.delete(pageId)
  }
}

function freshMemo(): PageMemo {
  const none = undefined
  const seen = { world: none, frame: none, point: none, loading: none, failure: none }
  return { navSeq: 0, docSeq: 0, own: false, refs: new RefBook(), ...seen, notes: [] }
}
