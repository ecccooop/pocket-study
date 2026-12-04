import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import { Check, Copy } from 'lucide-react'

interface MarkdownViewProps {
  content: string
  fontSize?: 'sm' | 'md' | 'lg'
  /** In reading mode, render {{cloze}} and ==cloze== as clean highlighted marks */
  formatClozeAsHighlight?: boolean
  className?: string
}

function preprocessReadingMarkdown(raw: string, formatClozeAsHighlight: boolean): string {
  if (!formatClozeAsHighlight) return raw
  // Replace {{text}} and ==text== outside code blocks with bold-highlight visual style
  const parts = raw.split(/(```[\s\S]*?```)/g)
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part
      return part
        .replace(/\{\{(.+?)\}\}/g, '**【$1】**')
        .replace(/==(.+?)==/g, '**【$1】**')
    })
    .join('')
}

function CodeBlock({ children, className }: { children?: React.ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false)

  const extractText = (node: React.ReactNode): string => {
    if (typeof node === 'string') return node
    if (Array.isArray(node)) return node.map(extractText).join('')
    if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
      return extractText(node.props.children)
    }
    return ''
  }

  const handleCopy = async () => {
    const text = extractText(children)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative group my-2.5">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-md bg-slate-700/90 px-2 py-1 text-[11px] text-slate-100 active:scale-95"
      >
        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
        <span>{copied ? '已复制' : '复制'}</span>
      </button>
      <pre className={className}>{children}</pre>
    </div>
  )
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({
  content,
  fontSize = 'md',
  formatClozeAsHighlight = true,
  className = '',
}) => {
  const processed = preprocessReadingMarkdown(content, formatClozeAsHighlight)

  return (
    <div className={`md-body text-size-${fontSize} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          pre({ children, ...props }) {
            return <CodeBlock {...props}>{children}</CodeBlock>
          },
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline underline-offset-2"
              >
                {children}
              </a>
            )
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  )
}
