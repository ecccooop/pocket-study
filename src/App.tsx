import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookOpen, Bot, Brain, Settings, Upload } from 'lucide-react'
import { BlockEditorModal } from './components/BlockEditorModal'
import { GrokAskSheet } from './components/GrokAskSheet'
import { SubjectModal } from './components/SubjectModal'
import { DEFAULT_SETTINGS, db, getSettings, saveSettings, uid } from './db'
import { seedDemoDataIfNeeded } from './lib/demoSeed'
import { createNewFSRSCard, isCardDue, reviewFSRSCard, type Grade } from './lib/fsrs'
import {
  extractCardsFromMarkdown,
  parseMarkdownIntoBlocks,
  type SplitMode,
} from './lib/markdownParser'
import { AICoachPage } from './pages/AICoachPage'
import { ImportPage } from './pages/ImportPage'
import { LibraryPage } from './pages/LibraryPage'
import { ReviewPage } from './pages/ReviewPage'
import { SettingsPage } from './pages/SettingsPage'
import type {
  AppSettings,
  BlockImage,
  CardType,
  Flashcard,
  KnowledgeBlock,
  SourceAI,
  Subject,
} from './types'

type TabId = 'library' | 'review' | 'import' | 'ai' | 'settings'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('library')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [blocks, setBlocks] = useState<KnowledgeBlock[]>([])
  const [cards, setCards] = useState<Flashcard[]>([])
  const [todayReviewCount, setTodayReviewCount] = useState(0)
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)

  const [activeSubjectId, setActiveSubjectId] = useState('')
  const [pendingReviewSubjectId, setPendingReviewSubjectId] = useState<string | null>(null)

  // Modals & bottom sheets
  const [subjectModalOpen, setSubjectModalOpen] = useState(false)
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null)

  const [blockModalOpen, setBlockModalOpen] = useState(false)
  const [editingBlock, setEditingBlock] = useState<KnowledgeBlock | null>(null)
  const [newBlockSubjectId, setNewBlockSubjectId] = useState('')

  const [grokTarget, setGrokTarget] = useState<{
    subject: Subject
    block: KnowledgeBlock
    excerpt?: string
  } | null>(null)

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  const reloadAll = useCallback(async () => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)

    const [subs, blks, cds, cfg, todayCount] = await Promise.all([
      db.subjects.orderBy('order').toArray(),
      db.blocks.toArray(),
      db.cards.toArray(),
      getSettings(),
      db.reviews.where('reviewedAt').aboveOrEqual(startOfToday.getTime()).count(),
    ])

    const liveSubs = subs.filter((s) => !s.deleted)
    const liveBlocks = blks.filter((b) => !b.deleted)
    const liveCards = cds.filter((c) => !c.deleted)

    setSubjects(liveSubs)
    setBlocks(liveBlocks)
    setCards(liveCards)
    setSettings(cfg)
    setTodayReviewCount(todayCount)
    setActiveSubjectId((prev) =>
      liveSubs.some((s) => s.id === prev) ? prev : liveSubs[0]?.id || ''
    )
  }, [])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      await seedDemoDataIfNeeded(false)
      if (mounted) {
        await reloadAll()
        setLoading(false)
      }
    })()

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    return () => {
      mounted = false
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
    }
  }, [reloadAll])

  // Apply reading theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme || 'light')
  }, [settings.theme])

  const totalDueCount = useMemo(() => {
    const now = new Date()
    return cards.filter((c) => isCardDue(c.fsrs, now)).length
  }, [cards])

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    const next = await saveSettings(partial)
    setSettings(next)
  }

  const handleSaveSubject = async (data: {
    id?: string
    name: string
    description: string
    color: string
    icon: string
    desiredRetention: number
    dailyNewLimit: number
  }) => {
    const now = Date.now()
    if (data.id) {
      const existing = await db.subjects.get(data.id)
      if (existing) {
        await db.subjects.put({
          ...existing,
          ...data,
          updatedAt: now,
        })
      }
    } else {
      const newSub: Subject = {
        id: uid('sub'),
        name: data.name,
        description: data.description,
        color: data.color,
        icon: data.icon,
        desiredRetention: data.desiredRetention,
        dailyNewLimit: data.dailyNewLimit,
        order: subjects.length,
        createdAt: now,
        updatedAt: now,
      }
      await db.subjects.put(newSub)
      setActiveSubjectId(newSub.id)
    }
    await reloadAll()
  }

  const handleDeleteSubject = async (subjectId: string) => {
    const now = Date.now()
    await db.transaction('rw', db.subjects, db.blocks, db.cards, async () => {
      const sub = await db.subjects.get(subjectId)
      if (sub) await db.subjects.put({ ...sub, deleted: true, updatedAt: now })
      const subBlocks = await db.blocks.where('subjectId').equals(subjectId).toArray()
      for (const b of subBlocks) {
        await db.blocks.put({ ...b, deleted: true, updatedAt: now })
      }
      const subCards = await db.cards.where('subjectId').equals(subjectId).toArray()
      for (const c of subCards) {
        await db.cards.put({ ...c, deleted: true, updatedAt: now })
      }
    })
    await reloadAll()
  }

  const handleSaveBlock = async (data: {
    id?: string
    subjectId: string
    chapter: string
    title: string
    content: string
    tags: string[]
    sourceAI: SourceAI
    images: BlockImage[]
    alsoCreateCards: boolean
  }) => {
    const now = Date.now()
    const sub = subjects.find((s) => s.id === data.subjectId)
    let savedBlockId = data.id || uid('blk')

    if (data.id) {
      const existing = await db.blocks.get(data.id)
      if (existing) {
        await db.blocks.put({
          ...existing,
          subjectId: data.subjectId,
          chapter: data.chapter,
          title: data.title,
          content: data.content,
          tags: data.tags,
          sourceAI: data.sourceAI,
          images: data.images,
          updatedAt: now,
        })
      }
    } else {
      const newBlk: KnowledgeBlock = {
        id: savedBlockId,
        subjectId: data.subjectId,
        chapter: data.chapter,
        title: data.title,
        content: data.content,
        tags: data.tags,
        sourceAI: data.sourceAI,
        images: data.images,
        grokNotes: [],
        order: blocks.filter((b) => b.subjectId === data.subjectId).length,
        createdAt: now,
        updatedAt: now,
      }
      await db.blocks.put(newBlk)

      if (data.alsoCreateCards) {
        const extracted = extractCardsFromMarkdown(data.title, data.content)
        const retention = sub?.desiredRetention ?? 0.9
        if (extracted.length > 0) {
          for (const draft of extracted) {
            await db.cards.put({
              id: uid('card'),
              subjectId: data.subjectId,
              blockId: savedBlockId,
              type: draft.type,
              front: draft.front,
              back: draft.back,
              hint: draft.hint,
              fsrs: await createNewFSRSCard(retention),
              createdAt: now,
              updatedAt: now,
            })
          }
        } else {
          await db.cards.put({
            id: uid('card'),
            subjectId: data.subjectId,
            blockId: savedBlockId,
            type: 'block',
            front: data.title,
            back: data.content,
            hint: data.chapter,
            fsrs: await createNewFSRSCard(retention),
            createdAt: now,
            updatedAt: now,
          })
        }
      }
    }

    setActiveSubjectId(data.subjectId)
    await reloadAll()
  }

  const handleDeleteBlock = async (blockId: string) => {
    const now = Date.now()
    const blk = await db.blocks.get(blockId)
    if (blk) {
      await db.blocks.put({ ...blk, deleted: true, updatedAt: now })
    }
    await reloadAll()
  }

  const handleTogglePinBlock = async (block: KnowledgeBlock) => {
    await db.blocks.put({
      ...block,
      isPinned: !block.isPinned,
      updatedAt: Date.now(),
    })
    await reloadAll()
  }

  const handleQuickAddBlockCard = async (subject: Subject, block: KnowledgeBlock) => {
    const now = Date.now()
    const extracted = extractCardsFromMarkdown(block.title, block.content)
    const existingFronts = new Set(
      cards.filter((c) => c.blockId === block.id).map((c) => c.front.trim())
    )

    let added = 0
    for (const draft of extracted) {
      if (existingFronts.has(draft.front.trim())) continue
      await db.cards.put({
        id: uid('card'),
        subjectId: subject.id,
        blockId: block.id,
        type: draft.type,
        front: draft.front,
        back: draft.back,
        hint: draft.hint,
        fsrs: await createNewFSRSCard(subject.desiredRetention),
        createdAt: now,
        updatedAt: now,
      })
      added++
    }

    if (added === 0 && !existingFronts.has(block.title.trim())) {
      await db.cards.put({
        id: uid('card'),
        subjectId: subject.id,
        blockId: block.id,
        type: 'block',
        front: block.title,
        back: block.content,
        hint: block.chapter,
        fsrs: await createNewFSRSCard(subject.desiredRetention),
        createdAt: now,
        updatedAt: now,
      })
    }

    await reloadAll()
  }

  const handleSaveGrokReplyToBlock = async (question: string, answer: string) => {
    if (!grokTarget) return
    const existing = await db.blocks.get(grokTarget.block.id)
    if (!existing) return
    const now = Date.now()
    const nextBlock: KnowledgeBlock = {
      ...existing,
      grokNotes: [
        ...(existing.grokNotes || []),
        {
          id: uid('gnote'),
          question,
          answer,
          createdAt: now,
        },
      ],
      updatedAt: now,
    }
    await db.blocks.put(nextBlock)

    // Also auto-extract any new cloze/QA flashcards inside Grok's returned supplemental block!
    const extracted = extractCardsFromMarkdown(`${existing.title}（Grok 补充）`, answer)
    for (const draft of extracted) {
      await db.cards.put({
        id: uid('card'),
        subjectId: existing.subjectId,
        blockId: existing.id,
        type: draft.type,
        front: draft.front,
        back: draft.back,
        hint: draft.hint,
        fsrs: await createNewFSRSCard(grokTarget.subject.desiredRetention),
        createdAt: now,
        updatedAt: now,
      })
    }

    await reloadAll()
  }

  const handleDeleteGrokNote = async (block: KnowledgeBlock, noteId: string) => {
    await db.blocks.put({
      ...block,
      grokNotes: (block.grokNotes || []).filter((n) => n.id !== noteId),
      updatedAt: Date.now(),
    })
    await reloadAll()
  }

  const handleImportBlocks = async (params: {
    subjectId: string
    sourceAI: SourceAI
    rawMarkdown: string
    splitMode: SplitMode
    fallbackChapter: string
    autoExtractCards: boolean
    alsoCreateBlockCards: boolean
    sharedImages: BlockImage[]
  }) => {
    const parsed = parseMarkdownIntoBlocks(
      params.rawMarkdown,
      params.splitMode,
      params.fallbackChapter
    )
    const sub = subjects.find((s) => s.id === params.subjectId)
    const retention = sub?.desiredRetention ?? 0.9
    const now = Date.now()
    const baseOrder = blocks.filter((b) => b.subjectId === params.subjectId).length

    const newBlocks: KnowledgeBlock[] = []
    const newCards: Flashcard[] = []

    for (let i = 0; i < parsed.length; i++) {
      const draft = parsed[i]
      const blkId = uid('blk')
      newBlocks.push({
        id: blkId,
        subjectId: params.subjectId,
        chapter: draft.chapter,
        title: draft.title,
        content: draft.content,
        tags: draft.tags,
        sourceAI: params.sourceAI,
        images: i === 0 ? params.sharedImages : [],
        grokNotes: [],
        order: baseOrder + i,
        createdAt: now,
        updatedAt: now,
      })

      if (params.autoExtractCards) {
        for (const cDraft of draft.extractedCards) {
          newCards.push({
            id: uid('card'),
            subjectId: params.subjectId,
            blockId: blkId,
            type: cDraft.type,
            front: cDraft.front,
            back: cDraft.back,
            hint: cDraft.hint,
            fsrs: await createNewFSRSCard(retention),
            createdAt: now,
            updatedAt: now,
          })
        }
      }

      if (params.alsoCreateBlockCards) {
        newCards.push({
          id: uid('card'),
          subjectId: params.subjectId,
          blockId: blkId,
          type: 'block',
          front: draft.title,
          back: draft.content,
          hint: draft.chapter,
          fsrs: await createNewFSRSCard(retention),
          createdAt: now,
          updatedAt: now,
        })
      }
    }

    await db.transaction('rw', db.blocks, db.cards, async () => {
      await db.blocks.bulkPut(newBlocks)
      if (newCards.length > 0) {
        await db.cards.bulkPut(newCards)
      }
    })

    await reloadAll()
    return { blockCount: newBlocks.length, cardCount: newCards.length }
  }

  const handleImportHtmlBlocks = async (params: {
    subjectId: string
    sourceAI: SourceAI
    chapter: string
    items: { title: string; html: string; plainSummary: string }[]
  }) => {
    const now = Date.now()
    const baseOrder = blocks.filter((b) => b.subjectId === params.subjectId).length
    const newBlocks: KnowledgeBlock[] = params.items.map((item, i) => ({
      id: uid('blk'),
      subjectId: params.subjectId,
      chapter: params.chapter,
      title: item.title,
      content: item.plainSummary,
      htmlSnapshot: item.html,
      tags: ['图解网页'],
      sourceAI: params.sourceAI,
      images: [],
      grokNotes: [],
      order: baseOrder + i,
      createdAt: now,
      updatedAt: now,
    }))
    await db.blocks.bulkPut(newBlocks)
    await reloadAll()
    return { blockCount: newBlocks.length }
  }

  const handleReviewCard = async (card: Flashcard, grade: Grade, retention: number) => {
    const nextFsrs = await reviewFSRSCard(card.fsrs, grade, retention)
    const now = Date.now()
    await db.transaction('rw', db.cards, db.reviews, async () => {
      await db.cards.put({
        ...card,
        fsrs: nextFsrs,
        updatedAt: now,
      })
      await db.reviews.put({
        id: uid('rev'),
        cardId: card.id,
        subjectId: card.subjectId,
        rating: grade,
        reviewedAt: now,
      })
    })
    await reloadAll()
  }

  const handleCreateCard = async (data: {
    subjectId: string
    type: CardType
    front: string
    back: string
    hint?: string
  }) => {
    const sub = subjects.find((s) => s.id === data.subjectId)
    const now = Date.now()
    await db.cards.put({
      id: uid('card'),
      subjectId: data.subjectId,
      type: data.type,
      front: data.front,
      back: data.back,
      hint: data.hint,
      fsrs: await createNewFSRSCard(sub?.desiredRetention ?? 0.9),
      createdAt: now,
      updatedAt: now,
    })
    await reloadAll()
  }

  const handleDeleteCard = async (cardId: string) => {
    const existing = await db.cards.get(cardId)
    if (existing) {
      await db.cards.put({ ...existing, deleted: true, updatedAt: Date.now() })
    }
    await reloadAll()
  }

  const handleResetDemo = async () => {
    await seedDemoDataIfNeeded(true)
    await reloadAll()
  }

  const handleClearAll = async () => {
    await db.transaction('rw', db.subjects, db.blocks, db.cards, db.reviews, async () => {
      await db.subjects.clear()
      await db.blocks.clear()
      await db.cards.clear()
      await db.reviews.clear()
    })
    await saveSettings({ hasSeededDemo: true })
    await reloadAll()
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        正在加载口袋知识库...
      </div>
    )
  }

  const navItems: { id: TabId; label: string; icon: typeof BookOpen; badge?: number }[] = [
    { id: 'library', label: '资料库', icon: BookOpen },
    { id: 'review', label: '背诵', icon: Brain, badge: totalDueCount },
    { id: 'import', label: '导入', icon: Upload },
    { id: 'ai', label: 'AI协作', icon: Bot },
    { id: 'settings', label: '同步', icon: Settings },
  ]

  return (
    <div className="mx-auto min-h-full max-w-2xl">
      {activeTab === 'library' && (
        <LibraryPage
          subjects={subjects}
          blocks={blocks}
          cards={cards}
          settings={settings}
          activeSubjectId={activeSubjectId}
          onSelectSubject={setActiveSubjectId}
          onOpenNewSubject={() => {
            setEditingSubject(null)
            setSubjectModalOpen(true)
          }}
          onEditSubject={(sub) => {
            setEditingSubject(sub)
            setSubjectModalOpen(true)
          }}
          onOpenNewBlock={(subId) => {
            setEditingBlock(null)
            setNewBlockSubjectId(subId)
            setBlockModalOpen(true)
          }}
          onEditBlock={(blk) => {
            setEditingBlock(blk)
            setNewBlockSubjectId(blk.subjectId)
            setBlockModalOpen(true)
          }}
          onTogglePinBlock={handleTogglePinBlock}
          onAskGrok={(subject, block, excerpt) => setGrokTarget({ subject, block, excerpt })}
          onQuickAddBlockCard={handleQuickAddBlockCard}
          onDeleteGrokNote={handleDeleteGrokNote}
          onGoToReviewSubject={(subId) => {
            setPendingReviewSubjectId(subId)
            setActiveTab('review')
          }}
        />
      )}

      {activeTab === 'review' && (
        <ReviewPage
          subjects={subjects}
          blocks={blocks}
          cards={cards}
          todayReviewCount={todayReviewCount}
          settings={settings}
          initialSubjectId={pendingReviewSubjectId}
          onClearInitialSubject={() => setPendingReviewSubjectId(null)}
          onReviewCard={handleReviewCard}
          onCreateCard={handleCreateCard}
          onDeleteCard={handleDeleteCard}
          onAskGrok={(subject, block, excerpt) => setGrokTarget({ subject, block, excerpt })}
        />
      )}

      {activeTab === 'import' && (
        <ImportPage
          subjects={subjects}
          defaultSubjectId={activeSubjectId}
          onOpenNewSubject={() => {
            setEditingSubject(null)
            setSubjectModalOpen(true)
          }}
          onImportBlocks={handleImportBlocks}
          onImportHtmlBlocks={handleImportHtmlBlocks}
          onGoToLibrary={(subId) => {
            setActiveSubjectId(subId)
            setActiveTab('library')
          }}
        />
      )}

      {activeTab === 'ai' && (
        <AICoachPage settings={settings} onSaveSettings={handleUpdateSettings} />
      )}

      {activeTab === 'settings' && (
        <SettingsPage
          settings={settings}
          canInstallPWA={Boolean(deferredPrompt)}
          onTriggerInstallPWA={async () => {
            if (!deferredPrompt) return
            await deferredPrompt.prompt()
            await deferredPrompt.userChoice
            setDeferredPrompt(null)
          }}
          onSaveSettings={handleUpdateSettings}
          onDataChanged={reloadAll}
          onResetDemoData={handleResetDemo}
          onClearAllData={handleClearAll}
        />
      )}

      {/* Fixed Android-style Bottom Navigation Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-card) 94%, transparent)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center py-2 text-[11px] font-semibold transition ${
                  active ? 'text-blue-600' : ''
                }`}
                style={!active ? { color: 'var(--text-muted)' } : undefined}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 min-w-[16px] rounded-full bg-rose-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="mt-0.5">{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Modals & Sheets */}
      <SubjectModal
        open={subjectModalOpen}
        initial={editingSubject}
        onClose={() => setSubjectModalOpen(false)}
        onSave={handleSaveSubject}
        onDelete={handleDeleteSubject}
      />

      <BlockEditorModal
        open={blockModalOpen}
        subjects={subjects}
        defaultSubjectId={newBlockSubjectId || activeSubjectId}
        initial={editingBlock}
        onClose={() => setBlockModalOpen(false)}
        onSave={handleSaveBlock}
        onDelete={handleDeleteBlock}
      />

      {grokTarget && (
        <GrokAskSheet
          open={Boolean(grokTarget)}
          onClose={() => setGrokTarget(null)}
          subject={grokTarget.subject}
          block={grokTarget.block}
          initialExcerpt={grokTarget.excerpt}
          settings={settings}
          onSaveReplyToBlock={handleSaveGrokReplyToBlock}
        />
      )}
    </div>
  )
}
