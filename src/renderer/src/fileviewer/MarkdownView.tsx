// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { FileContent } from '@shared/protocol'
import { trace } from '../components/lib/trace'
import { Mermaid } from './Mermaid'

const log = trace('fileviewer')

export function MarkdownView({ content }: { content: FileContent }): React.JSX.Element {
  const text = content.text ?? ''
  useEffect(() => {
    log('markdown-render', { bytes: text.length })
  }, [text.length])
  return (
    <div className="fv-pane show">
      <div className="fv-md">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) => (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
            code: ({ className, children, ...rest }) =>
              /\blanguage-mermaid\b/.test(className ?? '') ? (
                <Mermaid chart={String(children).replace(/\n$/, '')} />
              ) : (
                <code className={className} {...rest}>
                  {children}
                </code>
              )
          }}
        >
          {text}
        </ReactMarkdown>
      </div>
    </div>
  )
}
