// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { powerSaveBlocker } from 'electron'

type Blocker = Pick<typeof powerSaveBlocker, 'start' | 'stop'>

export class KeepAwake {
  private id: number | null = null

  public constructor(private readonly blocker?: Blocker) {}

  public set(on: boolean): void {
    if (on === (this.id !== null)) return
    const blocker = this.blocker ?? powerSaveBlocker
    if (on) this.id = blocker.start('prevent-app-suspension')
    else {
      blocker.stop(this.id!)
      this.id = null
    }
  }
}
