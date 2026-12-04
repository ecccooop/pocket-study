import React, { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  Eye,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { MarkdownView } from '../components/MarkdownView'
import {
  getCardStatusLabel,
  isCardDue,
  previewFSRSCard,
  type Grade,
  type PreviewOption,
} from '../lib/fsrs'
import { splitClozeSegments } from '../lib/markdownParser'
import type { AppSettings, CardType, Flashcard, KnowledgeBlock, Subject } from '../types'

interface ReviewPageProps {
  subjects: Subject[]
  blocks: KnowledgeBlock[]
  cards: Flashcard[]
  todayReviewCount: number
  settings: AppSettings
  initialSubjectId?: string | null
  onClearInitialSubject: () => void
  onReviewCard: (card: Flashcard, grade: Grade, retention: number) => Promise<void>
  onCreateCard: (data: {
    subjectId: string
    type: CardType
    front: string
    back: string
    hint?: string
  }) => Promise<void>
  onDeleteCard: (cardId: string) => Promise<void>
  onAskGrok: (subject: Subject, block: KnowledgeBlock, excerpt?: string) => void
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  subjects,
  blocks,
  cards,
  todayReviewCount,
  settings,
  initialSubjectId,
  onClearInitialSubject,
  onReviewCard,
  onCreateCard,
  onDeleteCard,
  onAskGrok,
}) => {
  const [sessionSubjectId, setSessionSubjectId] = useState<string | 'ALL' | null>(null)
  const [practiceAhead, setPracticeAhead] = useState(false)
  const [sessionQueueIds, setSessionQueueIds] = useState<string[]>([])
  const [revealed, setRevealed] = useState(false)
  const [revealedClozeIndices, setRevealedClozeIndices] = useState<number[]>([])
  const [previewOptions, setPreviewOptions] = useState<PreviewOption[]>([])
  const [showAddModal, setShowAddModal] = useState(false)
  const [showManageList, setShowManageList] = useState(false)

  // Add card form state
  const [newSubId, setNewSubId] = useState(subjects[0]?.id || '')
  const [newType, setNewType] = useState<CardType>('qa')
  const [newFront, setNewFront] = useState('')
  const [newBack, setNewBack] = useState('')

  useEffect(() => {
    if (!newSubId && subjects[0]) setNewSubId(subjects[0].id)
  }, [subjects, newSubId])

  const startSession = (subId: string | 'ALL', allowAhead = false) => {
    const now = new Date()
    const eligible = cards
      .filter((c) => (subId === 'ALL' ? true : c.subjectId === subId))
      .filter((c) => (allowAhead ? true : isCardDue(c.fsrs, now)))
      .sort((a, b) => new Date(a.fsrs.dueAt).getTime() - new Date(b.fsrs.dueAt).getTime())

    setSessionSubjectId(subId)
    setPracticeAhead(allowAhead)
    setSessionQueueIds(eligible.map((c) => c.id))
    setRevealed(false)
    setRevealedClozeIndices([])
  }

  useEffect(() => {
    if (initialSubjectId) {
      startSession(initialSubjectId, false)
      onClearInitialSubject()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSubjectId])

  const currentCard = useMemo(() => {
    if (sessionQueueIds.length === 0) return null
    return cards.find((c) => c.id === sessionQueueIds[0]) || null
  }, [sessionQueueIds, cards])

  const currentSubject = useMemo(() => {
    if (!currentCard) return null
    return subjects.find((s) => s.id === currentCard.subjectId) || null
  }, [currentCard, subjects])

  useEffect(() => {
    let active = true
    if (currentCard && currentSubject) {
      previewFSRSCard(currentCard.fsrs, currentSubject.desiredRetention).then((opts) => {
        if (active) setPreviewOptions(opts)
      })
    } else {
      setPreviewOptions([])
    }
    return () => {
      active = false
    }
  }, [currentCard, currentSubject])

  const handleGrade = async (grade: Grade) => {
    if (!currentCard || !currentSubject) return
    await onReviewCard(currentCard, grade, currentSubject.desiredRetention)
    setSessionQueueIds((prev) => {
      const rest = prev.slice(1)
      // If rated Again (1), re-queue it near the end of current session so user reinforces it immediately
      if (grade === 1) {
        return [...rest, currentCard.id]
      }
      return rest
    })
    setRevealed(false)
    setRevealedClozeIndices([])
  }

  const handleAskGrokFromCard = () => {
    if (!currentCard || !currentSubject) return
    const linkedBlock = currentCard.blockId
      ? blocks.find((b) => b.id === currentCard.blockId)
      : undefined

    const syntheticBlock: KnowledgeBlock = linkedBlock || {
      id: currentCard.id,
      subjectId: currentSubject.id,
      chapter: currentCard.hint || '背诵卡片',
      title: currentCard.type === 'cloze' ? '填空背诵卡' : currentCard.front.slice(0, 40),
      content: `【卡片正面】\n${currentCard.front}\n\n【卡片答案】\n${currentCard.back}`,
      tags: [],
      sourceAI: '混合AI',
      images: [],
      grokNotes: [],
      order: 0,
      createdAt: currentCard.createdAt,
      updatedAt: currentCard.updatedAt,
    }
    onAskGrok(currentSubject, syntheticBlock, currentCard.front)
  }

  const now = new Date()
  const totalDue = cards.filter((c) => isCardDue(c.fsrs, now)).length

  // Active review session screen
  if (sessionSubjectId !== null) {
    const sessionTitle =
      sessionSubjectId === 'ALL'
        ? '全部科目混合背诵'
        : subjects.find((s) => s.id === sessionSubjectId)?.name || '科目背诵'

    return (
      <div className="flex min-h-[calc(100vh-4.5rem)] flex-col pb-24">
        {/* Session top bar */}
        <div
          className="sticky top-0 z-20 flex items-center justify-between border-b px-4 py-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
        >
          <button
            type="button"
            onClick={() => setSessionSubjectId(null)}
            className="flex items-center gap-1 text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回</span>
          </button>

          <div className="text-center">
            <div className="text-xs font-bold">{sessionTitle}</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              剩余 {sessionQueueIds.length} 张 · {practiceAhead ? '提前加练' : 'FSRS 到期'}
            </div>
          </div>

          {currentCard ? (
            <button
              type="button"
              onClick={handleAskGrokFromCard}
              className="flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>问 Grok</span>
            </button>
          ) : (
            <div className="w-16" />
          )}
        </div>

        {/* Done state */}
        {!currentCard || !currentSubject ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <CheckCircle2 className="h-14 w-14 text-emerald-500" />
            <h2 className="mt-3 text-lg font-extrabold">这一轮背诵已完成！</h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              FSRS 算法已根据你的熟练度自动排好下次复习时间。保持节奏，遗忘前再见。
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setSessionSubjectId(null)}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                返回科目总览
              </button>
              {!practiceAhead && (
                <button
                  type="button"
                  onClick={() => startSession(sessionSubjectId, true)}
                  className="flex items-center gap-1 rounded-xl border px-4 py-2.5 text-sm font-semibold"
                  style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-card)' }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>提前加练</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col px-4 pt-4">
            {/* Card meta badge */}
            <div className="mb-2 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: currentSubject.color }}
                >
                  {currentSubject.name}
                </span>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
                >
                  {currentCard.type === 'cloze'
                    ? '填空卡'
                    : currentCard.type === 'qa'
                      ? '问答卡'
                      : '概念块卡'}
                </span>
              </div>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {getCardStatusLabel(currentCard.fsrs)} · 已复习 {currentCard.fsrs.reps} 次
              </span>
            </div>

            {/* Flashcard body */}
            <div
              className="flex-1 rounded-3xl border p-5 shadow-sm"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
            >
              {currentCard.hint && (
                <div className="mb-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  来自：{currentCard.hint}
                </div>
              )}

              {/* Cloze interactive card */}
              {currentCard.type === 'cloze' ? (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-blue-600">
                    点击蓝框逐个核对填空，或直接点底部“显示完整答案”
                  </div>
                  <div className="text-base leading-loose">
                    {splitClozeSegments(currentCard.front).map((seg, i) => {
                      if (!seg.isBlank) {
                        // Cleanly render inline code spans and bold markers inside cloze prompt
                        const tokens = seg.text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
                        return (
                          <span key={i}>
                            {tokens.map((tok, j) => {
                              if (tok.startsWith('`') && tok.endsWith('`')) {
                                return (
                                  <code
                                    key={j}
                                    className="mx-0.5 rounded px-1.5 py-0.5 text-[0.88em] font-mono"
                                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                                  >
                                    {tok.slice(1, -1)}
                                  </code>
                                )
                              }
                              if (tok.startsWith('**') && tok.endsWith('**')) {
                                return <strong key={j}>{tok.slice(2, -2)}</strong>
                              }
                              return <React.Fragment key={j}>{tok}</React.Fragment>
                            })}
                          </span>
                        )
                      }
                      const shown = revealed || revealedClozeIndices.includes(seg.index)
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setRevealedClozeIndices((prev) =>
                              prev.includes(seg.index) ? prev : [...prev, seg.index]
                            )
                          }
                          className={`mx-1 inline-block rounded-lg px-2 py-0.5 font-bold transition ${
                            shown
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'border border-dashed border-blue-500 bg-blue-500/10 text-blue-600'
                          }`}
                        >
                          {shown ? seg.text : '  点击揭晓  '}
                        </button>
                      )
                    })}
                  </div>
                  {revealed && (
                    <div
                      className="mt-4 border-t pt-3"
                      style={{ borderColor: 'var(--border-color)' }}
                    >
                      <div className="mb-1 text-xs font-bold text-emerald-600">完整解析渲染</div>
                      <MarkdownView
                        content={currentCard.back}
                        fontSize={settings.fontSize}
                        formatClozeAsHighlight={false}
                      />
                    </div>
                  )}
                </div>
              ) : (
                /* QA or Concept Block card */
                <div>
                  <div className="text-base font-bold leading-relaxed">
                    <MarkdownView
                      content={currentCard.front}
                      fontSize={settings.fontSize}
                      formatClozeAsHighlight={false}
                    />
                  </div>

                  {revealed && (
                    <div
                      className="mt-4 border-t pt-4"
                      style={{ borderColor: 'var(--border-color)' }}
                    >
                      <div className="mb-1.5 text-xs font-bold text-emerald-600">答案与详解</div>
                      <MarkdownView content={currentCard.back} fontSize={settings.fontSize} />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom action controls */}
            <div className="mt-4">
              {!revealed ? (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-md active:scale-[0.99]"
                >
                  <Eye className="h-5 w-5" />
                  <span>显示答案</span>
                </button>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {previewOptions.map((opt) => (
                    <button
                      key={opt.grade}
                      type="button"
                      onClick={() => handleGrade(opt.grade)}
                      className={`flex flex-col items-center justify-center rounded-2xl border py-2.5 px-1 transition active:scale-95 ${opt.colorClass}`}
                    >
                      <span className="text-sm font-extrabold">{opt.label}</span>
                      <span className="mt-0.5 text-[11px] font-medium opacity-85">
                        {opt.intervalText}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Dashboard screen (select subject for FSRS spaced repetition)
  return (
    <div className="pb-24">
      <div
        className="sticky top-0 z-20 border-b px-4 py-3 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 90%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Brain className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight">FSRS 算法背诵</h1>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                按科目独立记忆曲线 · 越背越准
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>加卡片</span>
          </button>
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {/* Hero stats card */}
        <div className="rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 p-4 text-white shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs opacity-85">今日全部科目待复习</div>
              <div className="mt-0.5 text-3xl font-black">{totalDue} 张</div>
              <div className="mt-1 text-[11px] opacity-85">
                今日已完成 {todayReviewCount} 次复习 · 总卡片库 {cards.length} 张
              </div>
            </div>
            <button
              type="button"
              disabled={cards.length === 0}
              onClick={() => startSession('ALL', totalDue === 0)}
              className="rounded-2xl bg-white px-4 py-2.5 text-xs font-extrabold text-blue-700 shadow-sm active:scale-95 disabled:opacity-50"
            >
              {totalDue > 0 ? '开始混背' : '提前加练'}
            </button>
          </div>
        </div>

        {/* Per-subject FSRS decks */}
        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              分科目背诵队列
            </h2>
            <button
              type="button"
              onClick={() => setShowManageList((v) => !v)}
              className="text-xs font-semibold text-blue-600"
            >
              {showManageList ? '收起全部卡片' : `管理全部卡片 (${cards.length})`}
            </button>
          </div>

          <div className="space-y-2.5">
            {subjects.map((sub) => {
              const subCards = cards.filter((c) => c.subjectId === sub.id)
              const subDue = subCards.filter((c) => isCardDue(c.fsrs, now)).length
              const subNew = subCards.filter((c) => c.fsrs.scheduleStatus === 'new').length

              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white"
                      style={{ backgroundColor: sub.color }}
                    >
                      {sub.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{sub.name}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        目标保留率 {Math.round(sub.desiredRetention * 100)}% · 共 {subCards.length} 张（新卡{' '}
                        {subNew}）
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={subCards.length === 0}
                    onClick={() => startSession(sub.id, subDue === 0)}
                    className="shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs active:scale-95 disabled:opacity-35"
                    style={{ backgroundColor: subDue > 0 ? sub.color : '#64748b' }}
                  >
                    {subDue > 0 ? `背 ${subDue} 张` : subCards.length > 0 ? '提前练' : '无卡片'}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        {/* Manage all cards collapsible list */}
        {showManageList && (
          <div className="space-y-2 pt-2">
            {cards.map((c) => {
              const sub = subjects.find((s) => s.id === c.subjectId)
              return (
                <div
                  key={c.id}
                  className="flex items-start justify-between gap-2 rounded-2xl border p-3 text-xs"
                  style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: sub?.color || '#64748b' }}
                      >
                        {sub?.name || '未知科目'}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {getCardStatusLabel(c.fsrs)} · 下次{' '}
                        {new Date(c.fsrs.dueAt).toLocaleDateString('zh-CN')}
                      </span>
                    </div>
                    <p className="line-clamp-2 font-semibold">{c.front}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(c.id)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                    aria-label="删除卡片"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add flashcard modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe border shadow-2xl"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
          >
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <h3 className="text-base font-bold">新建 FSRS 背诵卡片</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newSubId}
                  onChange={(e) => setNewSubId(e.target.value)}
                  className="rounded-xl border px-2.5 py-2 text-sm"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as CardType)}
                  className="rounded-xl border px-2.5 py-2 text-sm"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                >
                  <option value="qa">问答卡（Q/A）</option>
                  <option value="cloze">填空卡（{'{{挖空}}'}）</option>
                </select>
              </div>

              <textarea
                rows={3}
                value={newFront}
                onChange={(e) => setNewFront(e.target.value)}
                placeholder={
                  newType === 'cloze'
                    ? '例如：贝叶斯后验概率正比于 {{似然度}} 乘以 {{先验概率}}'
                    : '正面问题（支持 $LaTeX$ 公式）'
                }
                className="w-full rounded-xl border p-3 text-sm outline-none"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
              />

              {newType !== 'cloze' && (
                <textarea
                  rows={4}
                  value={newBack}
                  onChange={(e) => setNewBack(e.target.value)}
                  placeholder="背面答案与详解（支持 Markdown / 公式 / 代码）"
                  className="w-full rounded-xl border p-3 text-sm outline-none"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              )}

              <button
                type="button"
                disabled={!newFront.trim() || (newType !== 'cloze' && !newBack.trim())}
                onClick={async () => {
                  const backVal =
                    newType === 'cloze'
                      ? newFront.replace(/\{\{(.+?)\}\}/g, '**$1**').replace(/==(.+?)==/g, '**$1**')
                      : newBack.trim()
                  await onCreateCard({
                    subjectId: newSubId,
                    type: newType,
                    front: newFront.trim(),
                    back: backVal,
                  })
                  setNewFront('')
                  setNewBack('')
                  setShowAddModal(false)
                }}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white disabled:opacity-45"
              >
                加入 FSRS 背诵队列
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
