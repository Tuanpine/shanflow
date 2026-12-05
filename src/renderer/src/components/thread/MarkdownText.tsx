// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import {
  createContext,
  isValidElement,
  memo,
  Fragment,
  type ComponentProps,
  type ReactElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import Markdown, { type Components, type Options } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { toLines, useHighlightReady } from '../../fileviewer/highlight'
import { CodeCopyButton } from './prose/CopyButton'
import { HtmlSpecimen } from './prose/HtmlSpecimen'
import { keepFileUrls } from './prose/fileLink'
import { MdImage } from './prose/MdImage'
import { MermaidBlock } from './prose/MermaidBlock'
import { remarkChatBreaks } from './prose/remark-chat-breaks'
import { ThreadLink } from './prose/ThreadLink'
import { newSpawnState, rehypeStreamSpawn, SETTLE_LINGER_MS, syncSpawnMount } from './prose/stream-spawn'
import { useRevealedText } from './prose/useRevealedText'
import { useReportDrain } from './prose/reveal-drain'
import { closeOpenMarks } from './prose/close-open-marks'
import { threadShown } from './prose/thread-shown'
import { useThreadSession } from './thread-scope'

const REMARK_PLUGINS = [remarkGfm, remarkChatBreaks]
const DOC_REMARK_PLUGINS = [remarkGfm]

type SpawnAttrs = Pick<ComponentProps<'div'>, 'className' | 'style'> & { 'data-sa'?: string; 'data-dur'?: string }

function CodeBlock({ spawn, children }: { spawn?: SpawnAttrs | undefined; children?: React.ReactNode }) {
  const preRef = useRef<HTMLPreElement>(null)
  const getText = () => preRef.current?.textContent ?? ''
  const cls = spawn?.className ? `code-block ${spawn.className}` : 'code-block'
  return (
    <div ref={syncSpawnMount} {...spawn} className={cls}>
      <pre ref={preRef}>{children}</pre>
      <CodeCopyButton getText={getText} />
    </div>
  )
}

const StreamingCtx = createContext(false)

export const CodeSourceContext = createContext<((lang: string) => React.ReactNode) | null>(null)

type CodeElement = ReactElement<{ className?: string; children?: React.ReactNode }>

function codeChild(children: React.ReactNode): CodeElement | undefined {
  return isValidElement(children) ? (children as CodeElement) : undefined
}

function fencedLang(code: CodeElement): string | undefined {
  return /language-([\w-]+)/.exec(code.props.className ?? '')?.[1]
}

function fencedText(code: CodeElement): string {
  const c = code.props.children
  return typeof c === 'string' ? c : Array.isArray(c) ? c.join('') : ''
}

function PreBlock({ node: _node, children, ...rest }: ComponentProps<'pre'> & { node?: unknown }) {
  const streaming = useContext(StreamingCtx)
  const sourceOf = useContext(CodeSourceContext)
  const code = codeChild(children)
  const source = code && sourceOf ? sourceOf(fencedLang(code) ?? '') : null
  const spawn = rest as SpawnAttrs
  if (source)
    return (
      <div className="code-sourced">
        <div className="code-src">{source}</div>
        <CodeBlock spawn={spawn}>{children}</CodeBlock>
      </div>
    )
  const lang = code && !streaming ? fencedLang(code) : undefined
  if (code && lang === 'html')
    return <HtmlSpecimen html={fencedText(code)} source={<CodeBlock>{children}</CodeBlock>} />
  if (code && lang === 'mermaid')
    return (
      <MermaidBlock
        chart={fencedText(code).replace(/\n$/, '')}
        source={<CodeBlock>{children}</CodeBlock>}
      />
    )
  return <CodeBlock spawn={spawn}>{children}</CodeBlock>
}

function CodeText({
  node: _node,
  className,
  children,
  ...rest
}: ComponentProps<'code'> & { node?: unknown }) {
  'use no memo'
  const highlightReady = useHighlightReady()
  const lang = /language-([\w-]+)/.exec(className ?? '')?.[1]
  const raw = typeof children === 'string' ? children : Array.isArray(children) ? children.join('') : ''
  const lines = useMemo(
    () => (lang && raw ? toLines(raw.replace(/\n$/, ''), lang) : null),
    [raw, lang, highlightReady]
  )
  if (!lines) {
    return (
      <code ref={syncSpawnMount} className={className} {...rest}>
        {children}
      </code>
    )
  }
  return (
    <code className={className} {...rest}>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && '\n'}
          {line.map((t, j) =>
            t.cls ? (
              <span key={j} className={t.cls}>
                {t.text}
              </span>
            ) : (
              <Fragment key={j}>{t.text}</Fragment>
            )
          )}
        </Fragment>
      ))}
    </code>
  )
}

const MARKDOWN_COMPONENTS: Components = {
  pre: PreBlock,
  code: CodeText,
  span: ({ node: _node, ...props }) => <span ref={syncSpawnMount} {...props} />,
  li: ({ node: _node, ...props }) => <li ref={syncSpawnMount} {...props} />,
  a: ({ href, children }) => <ThreadLink href={href}>{children}</ThreadLink>,
  img: ({ src, alt }) => <MdImage src={typeof src === 'string' ? src : undefined} alt={alt} />,
  table: ({ node: _node, ...props }) => (
    <div className="md-table">
      <table {...props} />
    </div>
  )
}

const HUGE_TEXT = 50_000
const PREVIEW = 2_000

function HugeText({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="huge-text">
      <pre className="huge-pre">{open ? text : text.slice(0, PREVIEW) + '…'}</pre>
      <button className="huge-toggle" onClick={() => setOpen((o) => !o)}>
        {open ? 'Show less' : `Show full message (${text.length.toLocaleString()} chars)`}
      </button>
    </div>
  )
}

export const RENDER_THROTTLE_MS = 80

function useThrottledText(text: string, active: boolean): string {
  const [shown, setShown] = useState(text)
  const latest = useRef(text)
  latest.current = text
  const cooling = useRef(false)
  const pending = useRef(false)
  const mounted = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!active) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = undefined
      cooling.current = false
      pending.current = false
      setShown(latest.current)
      return
    }
    if (!mounted.current) {
      mounted.current = true
      setShown(latest.current)
      return
    }
    if (cooling.current) {
      pending.current = true
      return
    }
    cooling.current = true
    setShown(latest.current)
    const tick = (): void => {
      if (pending.current) {
        pending.current = false
        setShown(latest.current)
        timer.current = setTimeout(tick, RENDER_THROTTLE_MS)
      } else {
        cooling.current = false
      }
    }
    timer.current = setTimeout(tick, RENDER_THROTTLE_MS)
  }, [text, active])

  useEffect(() => () => clearTimeout(timer.current), [])

  return active ? shown : text
}

const liveMounted = new Set<string>()
const FRESH_MAX = 200

function firstLiveMount(
  key: string | undefined,
  streaming: boolean | undefined,
  length: number,
  arrived: boolean
): boolean {
  if (!streaming || key === undefined || liveMounted.has(key)) return false
  liveMounted.add(key)
  return arrived || length <= FRESH_MAX
}

export const MarkdownText = memo(function MarkdownText({
  text,
  streaming,
  doc,
  hold,
  whole,
  revealKey
}: {
  text: string
  streaming?: boolean | undefined
  doc?: boolean | undefined
  hold?: boolean | undefined
  whole?: boolean | undefined
  revealKey?: string | undefined
}) {
  const sessionId = useThreadSession()
  const [fresh] = useState(() => firstLiveMount(revealKey, streaming, text.length, threadShown(sessionId)))
  const spawn = useRef<Options['rehypePlugins']>(undefined)
  const settled = useRef(false)
  const firstRender = useRef(true)
  if (firstRender.current) {
    firstRender.current = false
    if (!streaming) settled.current = true
  }
  const live = !!streaming && !settled.current
  if (live && !spawn.current) spawn.current = [[rehypeStreamSpawn, { state: newSpawnState(fresh ? 0 : text.length) }]]
  const [linger, setLinger] = useState(false)
  const revealed = useRevealedText(text, live, !!hold, fresh)
  const draining = revealed.length < text.length
  useEffect(() => {
    if (settled.current) return
    if (streaming) {
      setLinger(true)
      return
    }
    if (!spawn.current || draining) return
    const t = setTimeout(() => {
      settled.current = true
      spawn.current = undefined
      if (revealKey !== undefined) liveMounted.delete(revealKey)
      setLinger(false)
    }, SETTLE_LINGER_MS)
    return () => clearTimeout(t)
  }, [streaming, draining])
  useReportDrain(draining, revealKey)
  const throttled = useThrottledText(revealed, live)
  const source = live || throttled.length < text.length ? closeOpenMarks(throttled) : throttled
  const rehype = live || linger ? spawn.current : undefined
  const md = useMemo(
    () => (
      <StreamingCtx.Provider value={live || linger}>
        <Markdown
          remarkPlugins={doc ? DOC_REMARK_PLUGINS : REMARK_PLUGINS}
          rehypePlugins={rehype}
          components={MARKDOWN_COMPONENTS}
          urlTransform={keepFileUrls}
        >
          {source}
        </Markdown>
      </StreamingCtx.Provider>
    ),
    [source, rehype, doc]
  )
  if (text.length > HUGE_TEXT && !whole) return <HugeText text={text} />
  return md
})
