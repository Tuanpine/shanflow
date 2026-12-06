// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { logger } from '../../platform/logger'
import type { AcpRecord, AcpStep } from './acp-step'

const log = logger('antigravity/acp-record')

export const acpFile = (saveDir: string, cid: string): string => join(saveDir, `${cid}.acp.jsonl`)

export type AcpMeta = Extract<AcpRecord, { k: 'meta' }>

export interface AcpConversation {
  steps: AcpStep[]
  meta: AcpMeta | undefined
  nextIndex: number
}

export class AcpRecordStore {
  public constructor(private readonly saveDir: () => string) {}

  public step(cid: string, step: AcpStep): void {
    this.append(cid, { k: 'step', step })
  }

  public meta(cid: string, meta: Omit<AcpMeta, 'k'>): void {
    this.append(cid, { k: 'meta', ...meta })
  }

  public load(cid: string): AcpConversation {
    const byId = new Map<string, AcpStep>()
    let meta: AcpMeta | undefined
    for (const rec of this.lines(cid)) {
      if (rec.k === 'step') byId.set(rec.step.id, rec.step)
      else if (rec.k === 'meta') meta = rec
    }
    const steps = [...byId.values()].sort((a, b) => a.index - b.index)
    return { steps, meta, nextIndex: Math.max(meta?.nextIndex ?? 0, (steps.at(-1)?.index ?? -1) + 1) }
  }

  public delete(cid: string): void {
    rmSync(acpFile(this.saveDir(), cid), { force: true })
  }

  private append(cid: string, rec: AcpRecord): void {
    try {
      mkdirSync(this.saveDir(), { recursive: true })
      appendFileSync(acpFile(this.saveDir(), cid), `${JSON.stringify(rec)}\n`, 'utf8')
    } catch (err) {
      log.warn(`record of ${cid} not written: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  private lines(cid: string): AcpRecord[] {
    const file = acpFile(this.saveDir(), cid)
    if (!existsSync(file)) return []
    return readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line) => {
        if (!line.trim()) return []
        try {
          return [JSON.parse(line) as AcpRecord]
        } catch {
          return []
        }
      })
  }
}
