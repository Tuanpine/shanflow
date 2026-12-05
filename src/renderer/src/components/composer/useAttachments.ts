// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent } from 'react'
import type { PromptImage, PromptFile } from '@shared/protocol'
import { ATTACHMENT_MAX_BYTES } from '@shared/protocol'
import { useStore } from '../../store'
import type { HeldFile } from '../../store/types'
import { type Attachment, readImage, attachmentFromImage } from './image'
import { collectFiles } from './collectFiles'
import { trace } from '../lib/trace'

const log = trace('attach')

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(r.error ?? new Error('read failed'))
    r.readAsDataURL(file)
  })
}

const MB = 1024 * 1024

export interface PastedImage {
  attachment: Attachment
  file: PromptFile | null
  held?: HeldFile | undefined
}

export function useAttachments(): {
  attachments: Attachment[]
  files: PromptFile[]
  imgError: string | null
  liveRef: React.RefObject<Attachment[]>
  fileLiveRef: React.RefObject<PromptFile[]>
  addFiles(files: FileList | File[]): Promise<void>
  remove(id: string): void
  removeFile(id: string): void
  load(imgs: Attachment[]): void
  loadFiles(files: PromptFile[]): void
  clear(): void
  onPickFiles(e: ChangeEvent<HTMLInputElement>): void
  pasteFiles(e: ClipboardEvent<HTMLDivElement>, onImages?: (imgs: PastedImage[]) => void): boolean
  dropFiles(e: DragEvent<HTMLDivElement>): boolean
} {
  const [attachments, setAttachments] = useState<Attachment[]>(() => {
    const s = useStore.getState()
    return ((s.activeId ? s.imageDrafts[s.activeId] : undefined) ?? []).map(attachmentFromImage)
  })
  const [files, setFiles] = useState<PromptFile[]>(() => {
    const s = useStore.getState()
    return (s.activeId ? s.fileDrafts[s.activeId] : undefined) ?? []
  })
  const [imgError, setImgError] = useState<string | null>(null)
  const flashError = (msg: string): void => {
    setImgError(msg)
    setTimeout(() => setImgError(null), 4000)
  }

  const liveRef = useRef(attachments)
  const fileLiveRef = useRef(files)
  useEffect(() => {
    liveRef.current = attachments
  }, [attachments])
  useEffect(() => {
    fileLiveRef.current = files
  }, [files])

  async function stageFromDisk(sid: string, file: File, path: string): Promise<void> {
    try {
      const staged = await window.api.stageAttachmentPath(sid, path, file.type)
      log('stage-file', { sid, id: staged.id, size: staged.size, byPath: true })
      setFiles((f) => [...f, staged])
    } catch (err) {
      log.error('stage-fail', { sid, size: file.size, byPath: true })
      flashError(err instanceof Error ? err.message : `Couldn’t attach "${file.name}".`)
    }
  }

  async function stageFiles(list: File[]): Promise<void> {
    const sid = useStore.getState().activeId
    if (!sid) {
      flashError('Open or start a session to attach files.')
      return
    }
    for (const file of list) {
      const path = window.api.pathForFile(file)
      if (path) {
        await stageFromDisk(sid, file, path)
        continue
      }
      if (file.size > ATTACHMENT_MAX_BYTES) {
        log.warn('reject-size', { sid, size: file.size, max: ATTACHMENT_MAX_BYTES })
        flashError(`"${file.name}" is too large — the limit is ${Math.round(ATTACHMENT_MAX_BYTES / MB)} MB.`)
        continue
      }
      try {
        const data = await fileToBase64(file)
        const staged = await window.api.stageAttachment(sid, file.name || 'file', file.type, data)
        log('stage-file', { sid, id: staged.id, size: file.size })
        setFiles((f) => [...f, staged])
      } catch (err) {
        log.error('stage-fail', { sid, size: file.size })
        flashError(err instanceof Error ? err.message : `Couldn’t attach "${file.name}".`)
      }
    }
  }

  async function stageOne(file: File): Promise<Omit<PastedImage, 'attachment'>> {
    const sid = useStore.getState().activeId
    if (file.size > ATTACHMENT_MAX_BYTES) return { file: null }
    try {
      const data = await fileToBase64(file)
      const held = { name: file.name || 'pasted-image.png', mediaType: file.type, data, size: file.size }
      if (!sid) return { file: null, held }
      const staged = await window.api.stageAttachment(sid, held.name, held.mediaType, held.data)
      log('stage-inline', { sid, id: staged.id, size: file.size })
      return { file: staged }
    } catch {
      log.warn('stage-inline-fail', { sid, size: file.size })
      return { file: null }
    }
  }

  async function addFiles(dropped: FileList | File[]): Promise<void> {
    const arr = Array.from(dropped)
    const imgs = arr.filter((f) => f.type.startsWith('image/'))
    const others = arr.filter((f) => !f.type.startsWith('image/'))
    if (imgs.length) {
      const read = (await Promise.all(imgs.map(readImage))).filter(
        (a): a is Attachment => a !== null
      )
      if (read.length < imgs.length) {
        log.warn('reject-image', { got: read.length, tried: imgs.length })
        flashError('Couldn’t read that image — try a PNG or JPEG.')
      }
      if (read.length) {
        log('stage-image', { count: read.length })
        setAttachments((a) => [...a, ...read])
      }
    }
    if (others.length) await stageFiles(others)
  }

  const remove = (id: string): void => {
    log('unstage-image', { id })
    setAttachments((list) => list.filter((x) => x.id !== id))
  }

  const removeFile = (id: string): void => {
    const sid = useStore.getState().activeId
    log('unstage-file', { sid, id })
    if (sid) window.api.unstageAttachment(sid, id).catch(() => {})
    setFiles((list) => list.filter((f) => f.id !== id))
  }

  const load = useCallback((imgs: Attachment[]): void => {
    setAttachments(imgs)
    liveRef.current = imgs
  }, [])
  const loadFiles = useCallback((fs: PromptFile[]): void => {
    setFiles(fs)
    fileLiveRef.current = fs
  }, [])
  const clear = useCallback((): void => {
    setAttachments([])
    liveRef.current = []
    setFiles([])
    fileLiveRef.current = []
  }, [])

  function onPickFiles(e: ChangeEvent<HTMLInputElement>): void {
    if (e.target.files) addFiles(e.target.files)
    e.target.value = ''
  }

  function pasteFiles(
    e: ClipboardEvent<HTMLDivElement>,
    onImages?: (imgs: PastedImage[]) => void
  ): boolean {
    const pasted = collectFiles(e.clipboardData)
    if (!pasted.length) return false
    e.preventDefault()
    if (!onImages) {
      void addFiles(pasted)
      return true
    }
    const imgs = pasted.filter((f) => f.type.startsWith('image/'))
    const others = pasted.filter((f) => !f.type.startsWith('image/'))
    if (imgs.length) {
      void Promise.all(
        imgs.map(async (f) => {
          const [attachment, copy] = await Promise.all([readImage(f), stageOne(f)])
          return attachment ? { attachment, ...copy } : null
        })
      ).then((read) => {
        const ok = read.filter((x): x is PastedImage => x !== null)
        if (ok.length < imgs.length) flashError('Couldn’t read that image — try a PNG or JPEG.')
        if (ok.length) onImages(ok)
      })
    }
    if (others.length) void stageFiles(others)
    return true
  }

  function dropFiles(e: DragEvent<HTMLDivElement>): boolean {
    const dropped = collectFiles(e.dataTransfer)
    if (dropped.length) {
      e.preventDefault()
      addFiles(dropped)
      return true
    }
    return false
  }

  return {
    attachments,
    files,
    imgError,
    liveRef,
    fileLiveRef,
    addFiles,
    remove,
    removeFile,
    load,
    loadFiles,
    clear,
    onPickFiles,
    pasteFiles,
    dropFiles
  }
}
