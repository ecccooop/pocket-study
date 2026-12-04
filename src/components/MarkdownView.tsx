import React, { useEffect, useId, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import rehypeHighlight from 'rehype-highlight'
import DOMPurify from 'dompurify'
import { Check, Copy, Maximize2, X } from 'lucide-react'

interface MarkdownViewProps {
  content: string
  fontSize?: 'sm' | 'md' | 'lg'
  /** In reading mode, render {{cloze}} and ==cloze== as clean highlighted marks */
  formatClozeAsHighlight?: boolean
  className?: string
  onZoomImage?: (src: string) => void
}

function preprocessReadingMarkdown(raw: string, formatClozeAsHighlight: boolean): string {
  // 1. Wrap standalone raw <svg>...</svg> outside code fences into ```svg fenced blocks
  const parts = raw.split(/(```[\s\S]*?```)/g)
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part
      let out = part.replace(/<svg\b[\s\S]*?<\/svg>/gi, (svgMatch) => {
        return `\n\`\`\`svg\n${svgMatch.trim()}\n\`\`\`\n`
      })
      if (formatClozeAsHighlight) {
        out = out
          .replace(/\{\{(.+?)\}\}/g, '**【$1】**')
          .replace(/==(.+?)==/g, '**【$1】**')
      }
      return out
    })
    .join('')
}

/** Allow standard http/https links plus embedded data:image/* base64 images */
function safeUrlTransform(url: string): string {
  const trimmed = url.trim()
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed
  }
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(trimmed)) {
    return trimmed
  }
  return ''
}

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children)
  }
  return ''
}

function SvgDiagramBlock({
  svgCode,
  onZoom,
}: {
  svgCode: string
  onZoom?: (dataUrl: string) => void
}) {
  const cleanSvg = useMemo(
    () =>
      DOMPurify.sanitize(svgCode, {
        USE_PROFILES: { svg: true, svgFilters: true },
        ADD_TAGS: ['foreignObject'],
      }),
    [svgCode]
  )

  const handleOpenZoom = () => {
    if (!onZoom) return
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleanSvg)}`
    onZoom(encoded)
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border bg-white p-2.5 shadow-xs" style={{ borderColor: 'var(--border-color)' }}>
      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
        <span>矢量图解（SVG）</span>
        {onZoom && (
          <button
            type="button"
            onClick={handleOpenZoom}
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 active:scale-95"
          >
            <Maximize2 className="h-3 w-3" />
            <span>全屏放大</span>
          </button>
        )}
      </div>
      <div
        onClick={handleOpenZoom}
        className="overflow-x-auto flex justify-center [&>svg]:max-w-full [&>svg]:h-auto cursor-zoom-in"
        dangerouslySetInnerHTML={{ __html: cleanSvg }}
      />
    </div>
  )
}

let mermaidInitialized = false

function MermaidDiagramBlock({
  code,
  onZoom,
}: {
  code: string
  onZoom?: (dataUrl: string) => void
}) {
  const rawId = useId()
  const renderId = `mmd_${rawId.replace(/[^a-zA-Z0-9_]/g, '')}`
  const [svgHtml, setSvgHtml] = useState<string>('')
  const [error, setError] = useState<string>('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const mermaidMod = await import('mermaid')
        const mermaid = mermaidMod.default
        if (!mermaidInitialized) {
          mermaid.initialize({
            startOnLoad: false,
            theme: 'default',
            securityLevel: 'strict',
          })
          mermaidInitialized = true
        }
        const { svg } = await mermaid.render(renderId, code.trim())
        if (!cancelled) {
          setSvgHtml(
            DOMPurify.sanitize(svg, {
              USE_PROFILES: { svg: true, svgFilters: true },
              ADD_TAGS: ['foreignObject'],
            })
          )
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error)?.message || 'Mermaid 图表语法解析失败')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [code, renderId])

  if (error) {
    return (
      <div className="my-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
        <div className="font-semibold text-amber-700">图解渲染提示：{error}</div>
        <pre className="mt-2 overflow-x-auto text-[11px]">{code}</pre>
      </div>
    )
  }

  if (!svgHtml) {
    return (
      <div className="my-2.5 rounded-xl border p-4 text-center text-xs text-slate-400">
        正在渲染结构图...
      </div>
    )
  }

  const handleOpenZoom = () => {
    if (!onZoom) return
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgHtml)}`
    onZoom(encoded)
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border bg-white p-2.5 shadow-xs" style={{ borderColor: 'var(--border-color)' }}>
      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
        <span>知识结构图（Mermaid）</span>
        {onZoom && (
          <button
            type="button"
            onClick={handleOpenZoom}
            className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 active:scale-95"
          >
            <Maximize2 className="h-3 w-3" />
            <span>全屏放大</span>
          </button>
        )}
      </div>
      <div
        onClick={handleOpenZoom}
        className="overflow-x-auto flex justify-center [&>svg]:max-w-full [&>svg]:h-auto cursor-zoom-in"
        dangerouslySetInnerHTML={{ __html: svgHtml }}
      />
    </div>
  )
}

function CodeBlock({
  children,
  className,
  onZoom,
}: {
  children?: React.ReactNode
  className?: string
  onZoom?: (src: string) => void
}) {
  const [copied, setCopied] = useState(false)

  // Detect ```svg or ```mermaid code blocks and render them visually!
  const codeChild = React.isValidElement<{ className?: string; children?: React.ReactNode }>(
    children
  )
    ? children
    : null
  const langClass = codeChild?.props?.className || ''
  const rawText = extractText(children).trim()

  if (/\blanguage-svg\b/i.test(langClass) || (/^<svg\b/i.test(rawText) && rawText.endsWith('</svg>'))) {
    return <SvgDiagramBlock svgCode={rawText} onZoom={onZoom} />
  }

  if (/\blanguage-mermaid\b/i.test(langClass)) {
    return <MermaidDiagramBlock code={rawText} onZoom={onZoom} />
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText)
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
  onZoomImage,
}) => {
  const [localZoomSrc, setLocalZoomSrc] = useState<string | null>(null)
  const processed = useMemo(
    () => preprocessReadingMarkdown(content, formatClozeAsHighlight),
    [content, formatClozeAsHighlight]
  )

  const handleZoom = (src: string) => {
    if (onZoomImage) {
      onZoomImage(src)
    } else {
      setLocalZoomSrc(src)
    }
  }

  return (
    <>
      <div className={`md-body text-size-${fontSize} ${className}`}>
        <ReactMarkdown
          urlTransform={safeUrlTransform}
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex, rehypeHighlight]}
          components={{
            pre({ children, ...props }) {
              return (
                <CodeBlock {...props} onZoom={handleZoom}>
                  {children}
                </CodeBlock>
              )
            },
            img({ src, alt }) {
              if (!src) return null
              return (
                <figure
                  className="my-3 overflow-hidden rounded-xl border bg-white"
                  style={{ borderColor: 'var(--border-color)' }}
                >
                  <img
                    src={src}
                    alt={alt || '配图'}
                    onClick={() => handleZoom(src)}
                    className="max-h-80 w-full cursor-zoom-in object-contain"
                  />
                  {alt && (
                    <figcaption className="bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500">
                      {alt}（点击全屏放大）
                    </figcaption>
                  )}
                </figure>
              )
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

      {localZoomSrc && (
        <div
          onClick={() => setLocalZoomSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3"
        >
          <img
            src={localZoomSrc}
            alt="放大查看"
            className="max-h-[90vh] max-w-full rounded-xl bg-white object-contain p-1"
          />
          <button
            type="button"
            onClick={() => setLocalZoomSrc(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </>
  )
}
