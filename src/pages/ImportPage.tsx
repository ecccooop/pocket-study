import React, { useMemo, useState } from 'react'
import { CheckCircle2, FileCode2, FileUp, ImagePlus, Layers, Sparkles, Upload, X } from 'lucide-react'
import { compressImageFile } from '../lib/imageUtils'
import { parseMarkdownIntoBlocks, type SplitMode } from '../lib/markdownParser'
import { uid } from '../db'
import type { BlockImage, SourceAI, Subject } from '../types'

const SOURCE_OPTIONS: SourceAI[] = ['GPT', 'Gemini', 'Grok', 'Claude', 'DeepSeek', '混合AI']

interface HtmlImportDraft {
  title: string
  html: string
  plainSummary: string
}

interface ImportPageProps {
  subjects: Subject[]
  defaultSubjectId: string
  onOpenNewSubject: () => void
  onImportBlocks: (params: {
    subjectId: string
    sourceAI: SourceAI
    rawMarkdown: string
    splitMode: SplitMode
    fallbackChapter: string
    autoExtractCards: boolean
    alsoCreateBlockCards: boolean
    sharedImages: BlockImage[]
  }) => Promise<{ blockCount: number; cardCount: number }>
  onImportHtmlBlocks: (params: {
    subjectId: string
    sourceAI: SourceAI
    chapter: string
    items: HtmlImportDraft[]
  }) => Promise<{ blockCount: number }>
  onGoToLibrary: (subjectId: string) => void
}

function extractHtmlMetadata(html: string, filename: string): HtmlImportDraft {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  const title =
    doc.querySelector('title')?.textContent?.trim() ||
    doc.querySelector('h1')?.textContent?.trim() ||
    filename.replace(/\.(html?|htm)$/i, '')

  // Clone and strip style/script/svg text to build a clean searchable & Grok-readable text summary
  const clone = doc.body?.cloneNode(true) as HTMLElement | null
  if (clone) {
    clone.querySelectorAll('script, style, svg').forEach((el) => el.remove())
  }
  const plainText = (clone?.textContent || '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()

  return {
    title,
    html,
    plainSummary: plainText.slice(0, 3500) || `已保存交互式图解网页：${title}`,
  }
}

export const ImportPage: React.FC<ImportPageProps> = ({
  subjects,
  defaultSubjectId,
  onOpenNewSubject,
  onImportBlocks,
  onImportHtmlBlocks,
  onGoToLibrary,
}) => {
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || '')
  const [sourceAI, setSourceAI] = useState<SourceAI>('Grok')
  const [splitMode, setSplitMode] = useState<SplitMode>('h2')
  const [fallbackChapter, setFallbackChapter] = useState('AI 导入章节')
  const [rawMarkdown, setRawMarkdown] = useState('')
  const [autoExtractCards, setAutoExtractCards] = useState(true)
  const [alsoCreateBlockCards, setAlsoCreateBlockCards] = useState(false)
  const [sharedImages, setSharedImages] = useState<BlockImage[]>([])
  const [imageMapByName, setImageMapByName] = useState<Record<string, string>>({})
  const [htmlDrafts, setHtmlDrafts] = useState<HtmlImportDraft[]>([])
  const [importing, setImporting] = useState(false)
  const [resultMsg, setResultMsg] = useState<{ blockCount: number; cardCount: number } | null>(null)

  React.useEffect(() => {
    if (!subjectId && subjects[0]) {
      setSubjectId(subjects[0].id)
    }
  }, [subjects, subjectId])

  // Automatically replace relative markdown image links like ![alt](fig1.png) with matched DataURLs
  const resolvedMarkdown = useMemo(() => {
    if (!rawMarkdown) return ''
    const keys = Object.keys(imageMapByName)
    if (keys.length === 0) return rawMarkdown
    return rawMarkdown.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (full, alt, rawPath) => {
      const cleaned = String(rawPath).trim().split(/[?#]/)[0]
      const basename = decodeURIComponent(cleaned.split(/[/\\]/).pop() || '').toLowerCase()
      const matched = imageMapByName[basename]
      if (matched) {
        return `![${alt || basename}](${matched})`
      }
      return full
    })
  }, [rawMarkdown, imageMapByName])

  const previewBlocks = useMemo(() => {
    return parseMarkdownIntoBlocks(resolvedMarkdown, splitMode, fallbackChapter || 'AI 导入章节')
  }, [resolvedMarkdown, splitMode, fallbackChapter])

  const detectedCardCount = useMemo(() => {
    return previewBlocks.reduce((acc, b) => acc + b.extractedCards.length, 0)
  }, [previewBlocks])

  const matchedImageCount = useMemo(() => {
    let count = 0
    const regex = /!\[[^\]]*\]\(data:image\//g
    while (regex.exec(resolvedMarkdown) !== null) count++
    return count
  }, [resolvedMarkdown])

  const handleBatchFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const mdChunks: string[] = []
    const newImages: BlockImage[] = []
    const newImageMap: Record<string, string> = {}
    const newHtmls: HtmlImportDraft[] = []

    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase()
      if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lower)) {
        const dataUrl = await compressImageFile(file)
        newImageMap[lower] = dataUrl
        newImages.push({
          id: uid('img'),
          dataUrl,
          caption: file.name.replace(/\.[^.]+$/, ''),
          source: '配图',
        })
      } else if (/\.(html?|htm)$/i.test(lower)) {
        const text = await file.text()
        newHtmls.push(extractHtmlMetadata(text, file.name))
      } else {
        const text = await file.text()
        const cleanName = file.name.replace(/\.(md|markdown|txt)$/i, '')
        if (/^#\s+/m.test(text)) {
          mdChunks.push(text.trim())
        } else {
          mdChunks.push(`# ${cleanName}\n\n${text.trim()}`)
        }
      }
    }

    if (Object.keys(newImageMap).length > 0) {
      setImageMapByName((prev) => ({ ...prev, ...newImageMap }))
    }
    if (newImages.length > 0) {
      setSharedImages((prev) => [...prev, ...newImages])
    }
    if (newHtmls.length > 0) {
      setHtmlDrafts((prev) => [...prev, ...newHtmls])
    }
    if (mdChunks.length > 0) {
      setRawMarkdown((prev) =>
        prev.trim() ? `${prev.trim()}\n\n${mdChunks.join('\n\n')}` : mdChunks.join('\n\n')
      )
    }
    setResultMsg(null)
  }

  const handleSubmit = async () => {
    if (!subjectId || (previewBlocks.length === 0 && htmlDrafts.length === 0)) return
    setImporting(true)
    try {
      let totalBlocks = 0
      let totalCards = 0

      if (htmlDrafts.length > 0) {
        const htmlRes = await onImportHtmlBlocks({
          subjectId,
          sourceAI,
          chapter: fallbackChapter.trim() || '图解网页',
          items: htmlDrafts,
        })
        totalBlocks += htmlRes.blockCount
      }

      if (previewBlocks.length > 0) {
        // Only attach images that were NOT already matched inline into the markdown text
        const unmatchedImages = sharedImages.filter(
          (img) => !resolvedMarkdown.includes(img.dataUrl)
        )
        const mdRes = await onImportBlocks({
          subjectId,
          sourceAI,
          rawMarkdown: resolvedMarkdown,
          splitMode,
          fallbackChapter: fallbackChapter.trim() || 'AI 导入章节',
          autoExtractCards,
          alsoCreateBlockCards,
          sharedImages: unmatchedImages,
        })
        totalBlocks += mdRes.blockCount
        totalCards += mdRes.cardCount
      }

      setResultMsg({ blockCount: totalBlocks, cardCount: totalCards })
      setRawMarkdown('')
      setSharedImages([])
      setImageMapByName({})
      setHtmlDrafts([])
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="pb-24">
      <div
        className="sticky top-0 z-20 border-b px-4 py-3 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 90%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Upload className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-extrabold leading-tight">多 AI 图文资料智能导入</h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              支持带图 HTML 网页 · MD+SVG/Mermaid/配图自动内嵌 · 拆块建卡
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {resultMsg && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>
                导入成功！新增 {resultMsg.blockCount} 个知识块，生成 {resultMsg.cardCount} 张 FSRS 背诵卡。
              </span>
            </div>
            <button
              type="button"
              onClick={() => onGoToLibrary(subjectId)}
              className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              去查看
            </button>
          </div>
        )}

        {/* Quick tip for importing Grok/Cursor illustrated web pages */}
        <div
          className="rounded-2xl border border-blue-500/25 bg-blue-500/8 p-3 text-xs leading-relaxed"
        >
          <div className="font-bold text-blue-700 dark:text-blue-300">
            想保留 Grok / Cursor 网页里的全部图片？
          </div>
          <p className="mt-0.5 opacity-90">
            直接让它导出<strong>单文件 .html</strong>（点下面「导入带图 HTML」原样离线看图），或在 Markdown 里内嵌 <code>```svg</code> / <code>```mermaid</code> / Base64 图，或者把 <code>.md</code> 和图片一起选中上传！
          </p>
        </div>

        {/* Subject & Source AI selectors */}
        <div
          className="rounded-2xl border p-3.5 space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  存入科目
                </label>
                <button
                  type="button"
                  onClick={onOpenNewSubject}
                  className="text-[11px] font-semibold text-blue-600"
                >
                  + 新建科目
                </button>
              </div>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                默认章节名（文档里没写 # 一级标题时使用）
              </label>
              <input
                type="text"
                value={fallbackChapter}
                onChange={(e) => setFallbackChapter(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
              这份资料是哪个 AI 写的？
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SOURCE_OPTIONS.map((ai) => (
                <button
                  key={ai}
                  type="button"
                  onClick={() => setSourceAI(ai)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    sourceAI === ai ? 'bg-indigo-600 text-white border-indigo-600' : ''
                  }`}
                  style={
                    sourceAI !== ai
                      ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                      : undefined
                  }
                >
                  {ai}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
              Markdown 自动分块方式
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'h2' as const, label: '按 ## 分块（推荐）' },
                { id: 'h3' as const, label: '按 ### 细拆' },
                { id: 'single' as const, label: '整篇作 1 块' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSplitMode(opt.id)}
                  className={`rounded-xl border px-2 py-2 text-xs font-semibold ${
                    splitMode === opt.id ? 'bg-blue-600 text-white border-blue-600' : ''
                  }`}
                  style={
                    splitMode !== opt.id
                      ? { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* File pickers & Markdown Input */}
        <div
          className="rounded-2xl border p-3.5 space-y-2.5"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold">选择文件或直接粘贴内容</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs active:scale-95">
                <FileCode2 className="h-3.5 w-3.5" />
                <span>导入带图 HTML</span>
                <input
                  type="file"
                  accept=".html,.htm,text/html"
                  multiple
                  className="hidden"
                  onChange={(e) => handleBatchFiles(e.target.files)}
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-500/12 px-2.5 py-1.5 text-xs font-semibold text-indigo-600">
                <FileUp className="h-3.5 w-3.5" />
                <span>选 .md + 图片</span>
                <input
                  type="file"
                  accept=".md,.markdown,.txt,image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleBatchFiles(e.target.files)}
                />
              </label>

              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-500/12 px-2.5 py-1.5 text-xs font-semibold text-blue-600">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>附配图</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleBatchFiles(e.target.files)}
                />
              </label>
            </div>
          </div>

          {/* Pending HTML illustrated pages */}
          {htmlDrafts.length > 0 && (
            <div className="space-y-1.5">
              {htmlDrafts.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-violet-700 dark:text-violet-300">
                      🌐 图解网页：{item.title}
                    </div>
                    <div className="text-[11px] opacity-80">
                      {(item.html.length / 1024).toFixed(1)} KB · 将原样保留全部图片/SVG/交互折叠
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHtmlDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-full p-1 text-rose-500"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            rows={8}
            value={rawMarkdown}
            onChange={(e) => {
              setRawMarkdown(e.target.value)
              setResultMsg(null)
            }}
            placeholder={`# 第一章 · 极限与连续\n\n## 两个重要极限\n支持公式 $\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$、支持 \`\`\`svg 和 \`\`\`mermaid 图解、也支持 Base64 图片或同名配图自动嵌入！\n\n- 第一个重要极限的值是 {{$1$}}。\n- 使用洛必达法则前必须先检查什么？ :: 是否满足 0/0 或 ∞/∞ 未定式。`}
            className="w-full rounded-xl border p-3 text-xs font-mono leading-relaxed outline-none focus:ring-2 focus:ring-blue-500/40"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />

          {sharedImages.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                已选 {sharedImages.length} 张图片
                {matchedImageCount > 0 ? `（其中 ${matchedImageCount} 张已自动匹配到 Markdown 正文位置！）` : '（将附在导入的知识块中）'}
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {sharedImages.map((img) => (
                  <div key={img.id} className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border">
                    <img src={img.dataUrl} alt="配图" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setSharedImages((prev) => prev.filter((i) => i.id !== img.id))}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Flashcard auto-extract toggles */}
          {rawMarkdown.trim().length > 0 && (
            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoExtractCards}
                  onChange={(e) => setAutoExtractCards(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                <span>
                  自动提取 {'{{挖空}}'} / {'==挖空=='} 和 <code>问题 :: 答案</code> 为背诵卡（已检出{' '}
                  <strong className="text-emerald-600">{detectedCardCount}</strong> 张）
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoCreateBlockCards}
                  onChange={(e) => setAlsoCreateBlockCards(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                <span>同时把每个知识块标题本身也生成 1 张「看标题回忆整块」概念卡</span>
              </label>
            </div>
          )}
        </div>

        {/* Live split preview & Import Submit */}
        {(previewBlocks.length > 0 || htmlDrafts.length > 0) && (
          <div
            className="rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Layers className="h-4 w-4 text-blue-600" />
                <span>
                  导入预览（共 {previewBlocks.length + htmlDrafts.length} 个知识块）
                </span>
              </div>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {htmlDrafts.map((h, i) => (
                <div
                  key={`html-${i}`}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold">🌐 {h.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      完整带图网页块（离线原样渲染 + 支持全屏查看）
                    </div>
                  </div>
                </div>
              ))}
              {previewBlocks.map((b, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold">{b.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {b.chapter} · {b.content.length} 字
                    </div>
                  </div>
                  {b.extractedCards.length > 0 && (
                    <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                      +{b.extractedCards.length} 卡
                    </span>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={importing || !subjectId}
              onClick={handleSubmit}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md active:scale-[0.99] disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {importing
                  ? '正在写入本地知识库...'
                  : `一键导入 ${previewBlocks.length + htmlDrafts.length} 个知识块`}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
