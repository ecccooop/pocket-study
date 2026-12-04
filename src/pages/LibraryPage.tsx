import React, { useMemo, useState } from 'react'
import {
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Edit3,
  Maximize2,
  Pin,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { MarkdownView } from '../components/MarkdownView'
import { isCardDue } from '../lib/fsrs'
import type { AppSettings, Flashcard, KnowledgeBlock, Subject } from '../types'

interface LibraryPageProps {
  subjects: Subject[]
  blocks: KnowledgeBlock[]
  cards: Flashcard[]
  settings: AppSettings
  activeSubjectId: string
  onSelectSubject: (id: string) => void
  onOpenNewSubject: () => void
  onEditSubject: (subject: Subject) => void
  onOpenNewBlock: (subjectId: string) => void
  onEditBlock: (block: KnowledgeBlock) => void
  onTogglePinBlock: (block: KnowledgeBlock) => Promise<void>
  onAskGrok: (subject: Subject, block: KnowledgeBlock, excerpt?: string) => void
  onQuickAddBlockCard: (subject: Subject, block: KnowledgeBlock) => Promise<void>
  onDeleteGrokNote: (block: KnowledgeBlock, noteId: string) => Promise<void>
  onGoToReviewSubject: (subjectId: string) => void
}

export const LibraryPage: React.FC<LibraryPageProps> = ({
  subjects,
  blocks,
  cards,
  settings,
  activeSubjectId,
  onSelectSubject,
  onOpenNewSubject,
  onEditSubject,
  onOpenNewBlock,
  onEditBlock,
  onTogglePinBlock,
  onAskGrok,
  onQuickAddBlockCard,
  onDeleteGrokNote,
  onGoToReviewSubject,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [collapsedBlockIds, setCollapsedBlockIds] = useState<Record<string, boolean>>({})
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null)
  const [fullscreenHtmlBlock, setFullscreenHtmlBlock] = useState<KnowledgeBlock | null>(null)
  const [toast, setToast] = useState('')

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2000)
  }

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSubjectId) || subjects[0] || null,
    [subjects, activeSubjectId]
  )

  const subjectDueMap = useMemo(() => {
    const map = new Map<string, number>()
    const now = new Date()
    for (const c of cards) {
      if (isCardDue(c.fsrs, now)) {
        map.set(c.subjectId, (map.get(c.subjectId) || 0) + 1)
      }
    }
    return map
  }, [cards])

  const blockCardCountMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of cards) {
      if (c.blockId) {
        map.set(c.blockId, (map.get(c.blockId) || 0) + 1)
      }
    }
    return map
  }, [cards])

  const filteredBlocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = blocks.filter((b) => {
      if (!q && activeSubject && b.subjectId !== activeSubject.id) return false
      if (!q) return true
      return (
        b.title.toLowerCase().includes(q) ||
        b.content.toLowerCase().includes(q) ||
        b.chapter.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      )
    })

    return list.sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1
      return a.order - b.order || b.updatedAt - a.updatedAt
    })
  }, [blocks, activeSubject, searchQuery])

  // Group blocks by chapter for crisp mobile hierarchy
  const groupedByChapter = useMemo(() => {
    const groups: { chapter: string; items: KnowledgeBlock[] }[] = []
    const map = new Map<string, KnowledgeBlock[]>()
    for (const blk of filteredBlocks) {
      const ch = blk.chapter || '未分类章节'
      if (!map.has(ch)) {
        const arr: KnowledgeBlock[] = []
        map.set(ch, arr)
        groups.push({ chapter: ch, items: arr })
      }
      map.get(ch)!.push(blk)
    }
    return groups
  }, [filteredBlocks])

  const toggleCollapse = (id: string) => {
    setCollapsedBlockIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleAskWithSelection = (subject: Subject, block: KnowledgeBlock) => {
    const selected = window.getSelection?.()?.toString().trim() || ''
    onAskGrok(subject, block, selected)
  }

  return (
    <div className="pb-24">
      {/* Top sticky header */}
      <div
        className="sticky top-0 z-20 border-b px-4 pt-3 pb-2.5 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 90%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight tracking-tight">口袋知识库</h1>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                多 AI 资料分块查阅 · 不懂直接问 Grok
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => activeSubject && onOpenNewBlock(activeSubject.id)}
            disabled={!activeSubject}
            className="flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm active:scale-95 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>写一块</span>
          </button>
        </div>

        {/* Search input */}
        <div className="relative mt-2.5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜全库知识点、公式关键词、标签..."
            className="w-full rounded-xl border py-2 pl-9 pr-8 text-sm outline-none focus:ring-2 focus:ring-blue-500/35"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-main)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Horizontal subject chips */}
        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {subjects.map((sub) => {
            const isActive = activeSubject?.id === sub.id && !searchQuery
            const dueCount = subjectDueMap.get(sub.id) || 0
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  onSelectSubject(sub.id)
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  isActive ? 'text-white shadow-sm' : ''
                }`}
                style={
                  isActive
                    ? { backgroundColor: sub.color, borderColor: sub.color }
                    : { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }
                }
              >
                <span className="text-[11px] opacity-90">{sub.icon}</span>
                <span>{sub.name}</span>
                {dueCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isActive ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {dueCount}
                  </span>
                )}
              </button>
            )
          })}
          <button
            type="button"
            onClick={onOpenNewSubject}
            className="flex shrink-0 items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-xs font-medium"
            style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新科目</span>
          </button>
        </div>
      </div>

      {/* Active Subject Banner */}
      {activeSubject && !searchQuery && (
        <div className="px-4 pt-3">
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: activeSubject.color }}
                >
                  {activeSubject.icon}
                </span>
                <h2 className="truncate text-sm font-bold">{activeSubject.name}</h2>
                <button
                  type="button"
                  onClick={() => onEditSubject(activeSubject)}
                  className="rounded-lg p-1 hover:bg-slate-500/10"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label="编辑科目设置"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                {activeSubject.description || '点击右上角齿轮可调整该科目的 FSRS 背诵保留率'} · 保留率{' '}
                {Math.round(activeSubject.desiredRetention * 100)}%
              </p>
            </div>

            <button
              type="button"
              onClick={() => onGoToReviewSubject(activeSubject.id)}
              className="flex shrink-0 flex-col items-center rounded-xl px-3 py-1.5 text-white shadow-sm active:scale-95"
              style={{ backgroundColor: activeSubject.color }}
            >
              <span className="text-[11px] opacity-90">去背本科</span>
              <span className="text-sm font-extrabold">
                {subjectDueMap.get(activeSubject.id) || 0} 待背
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Search hint */}
      {searchQuery && (
        <div className="px-4 pt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
          跨科目搜索「{searchQuery}」找到 <strong className="text-blue-600">{filteredBlocks.length}</strong> 个知识块
        </div>
      )}

      {/* Empty state */}
      {groupedByChapter.length === 0 ? (
        <div className="mx-4 mt-6 rounded-2xl border border-dashed p-8 text-center" style={{ borderColor: 'var(--border-color)' }}>
          <p className="text-sm font-semibold">这里还没有知识块</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            点击底部「导入」直接粘贴 GPT / Gemini / Grok 写的 Markdown，或点右上角「写一块」。
          </p>
        </div>
      ) : (
        <div className="space-y-5 px-4 pt-4">
          {groupedByChapter.map((group) => (
            <section key={group.chapter}>
              <div className="mb-2 flex items-center justify-between px-1">
                <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                  {group.chapter}
                </h3>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {group.items.length} 块
                </span>
              </div>

              <div className="space-y-3">
                {group.items.map((block) => {
                  const sub = subjects.find((s) => s.id === block.subjectId) || activeSubject!
                  const collapsed = Boolean(collapsedBlockIds[block.id])
                  const linkedCardCount = blockCardCountMap.get(block.id) || 0

                  return (
                    <article
                      key={block.id}
                      className="overflow-hidden rounded-2xl border shadow-xs transition"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
                      {/* Block header */}
                      <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2">
                        <button
                          type="button"
                          onClick={() => toggleCollapse(block.id)}
                          className="flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            {searchQuery && (
                              <span
                                className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white"
                                style={{ backgroundColor: sub.color }}
                              >
                                {sub.name}
                              </span>
                            )}
                            <span
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: 'var(--bg-subtle)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {block.sourceAI}
                            </span>
                            {block.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-600"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                          <h4 className="text-[15px] font-bold leading-snug">{block.title}</h4>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTogglePinBlock(block)}
                            className={`rounded-lg p-1.5 ${
                              block.isPinned ? 'text-amber-500 bg-amber-500/10' : ''
                            }`}
                            style={!block.isPinned ? { color: 'var(--text-muted)' } : undefined}
                            aria-label="置顶"
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCollapse(block.id)}
                            className="rounded-lg p-1.5"
                            style={{ color: 'var(--text-muted)' }}
                            aria-label={collapsed ? '展开' : '折叠'}
                          >
                            {collapsed ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronUp className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Block body */}
                      {!collapsed && (
                        <div className="px-4 pb-3">
                          {block.htmlSnapshot ? (
                            <div
                              className="my-2 overflow-hidden rounded-2xl border bg-white"
                              style={{ borderColor: 'var(--border-color)' }}
                            >
                              <div className="flex items-center justify-between border-b bg-slate-50 px-3 py-2 text-xs">
                                <span className="font-semibold text-slate-700">
                                  🌐 完整带图交互网页（离线可用）
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setFullscreenHtmlBlock(block)}
                                  className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
                                >
                                  <Maximize2 className="h-3 w-3" />
                                  <span>全屏看图解</span>
                                </button>
                              </div>
                              <iframe
                                title={block.title}
                                srcDoc={block.htmlSnapshot}
                                sandbox="allow-scripts allow-popups allow-same-origin"
                                className="h-[460px] w-full border-0 bg-white"
                              />
                            </div>
                          ) : (
                            <MarkdownView
                              content={block.content}
                              fontSize={settings.fontSize}
                              onZoomImage={setZoomImageUrl}
                            />
                          )}

                          {/* Gemini / Attached diagrams */}
                          {block.images && block.images.length > 0 && (
                            <div className="mt-3 grid grid-cols-1 gap-2">
                              {block.images.map((img) => (
                                <figure
                                  key={img.id}
                                  className="overflow-hidden rounded-xl border"
                                  style={{ borderColor: 'var(--border-color)' }}
                                >
                                  <img
                                    src={img.dataUrl}
                                    alt={img.caption || '配图'}
                                    onClick={() => setZoomImageUrl(img.dataUrl)}
                                    className="max-h-72 w-full cursor-zoom-in object-contain bg-white"
                                  />
                                  {img.caption && (
                                    <figcaption
                                      className="px-2.5 py-1 text-[11px]"
                                      style={{
                                        backgroundColor: 'var(--bg-subtle)',
                                        color: 'var(--text-muted)',
                                      }}
                                    >
                                      {img.caption}（点击放大）
                                    </figcaption>
                                  )}
                                </figure>
                              ))}
                            </div>
                          )}

                          {/* Appended Grok Q&A supplemental notes */}
                          {block.grokNotes && block.grokNotes.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {block.grokNotes.map((note) => (
                                <div
                                  key={note.id}
                                  className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-3"
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="flex items-center gap-1 text-xs font-bold text-blue-600">
                                      <Sparkles className="h-3.5 w-3.5" />
                                      <span>Grok 补充讲解：{note.question}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteGrokNote(block, note.id)}
                                      className="rounded p-1 text-rose-500/80 hover:bg-rose-500/10"
                                      aria-label="删除补充笔记"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                  <MarkdownView content={note.answer} fontSize={settings.fontSize} />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Action bar */}
                          <div
                            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                            style={{ borderColor: 'var(--border-color)' }}
                          >
                            <button
                              type="button"
                              onClick={() => handleAskWithSelection(sub, block)}
                              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs active:scale-95"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>发给 Grok 讲</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onQuickAddBlockCard(sub, block)
                                  showToast('已把本知识块加入 FSRS 算法背诵！')
                                }}
                                className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium active:scale-95"
                                style={{
                                  borderColor: 'var(--border-color)',
                                  backgroundColor: 'var(--bg-subtle)',
                                }}
                              >
                                <Brain className="h-3.5 w-3.5 text-emerald-600" />
                                <span>{linkedCardCount > 0 ? `背诵卡(${linkedCardCount})` : '加背诵'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onEditBlock(block)}
                                className="flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium active:scale-95"
                                style={{
                                  borderColor: 'var(--border-color)',
                                  backgroundColor: 'var(--bg-subtle)',
                                }}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>编辑/配图</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3"
        >
          <img
            src={zoomImageUrl}
            alt="放大查看"
            className="max-h-[90vh] max-w-full rounded-xl bg-white object-contain p-1"
          />
          <button
            type="button"
            onClick={() => setZoomImageUrl(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Fullscreen Interactive HTML Diagram Modal */}
      {fullscreenHtmlBlock?.htmlSnapshot && (
        <div className="fixed inset-0 z-50 flex flex-col bg-white">
          <div className="flex items-center justify-between border-b bg-slate-900 px-4 py-2.5 text-white">
            <span className="truncate text-xs font-bold">{fullscreenHtmlBlock.title}</span>
            <button
              type="button"
              onClick={() => setFullscreenHtmlBlock(null)}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold"
            >
              <X className="h-4 w-4" />
              <span>退出全屏</span>
            </button>
          </div>
          <iframe
            title={fullscreenHtmlBlock.title}
            srcDoc={fullscreenHtmlBlock.htmlSnapshot}
            sandbox="allow-scripts allow-popups allow-same-origin"
            className="flex-1 w-full border-0 bg-white"
          />
        </div>
      )}

      {/* Floating toast */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
