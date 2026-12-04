import Dexie, { type Table } from 'dexie'
import type {
  AppSettings,
  Flashcard,
  KnowledgeBlock,
  ReviewRecord,
  Subject,
} from './types'

export class PocketStudyDB extends Dexie {
  subjects!: Table<Subject, string>
  blocks!: Table<KnowledgeBlock, string>
  cards!: Table<Flashcard, string>
  reviews!: Table<ReviewRecord, string>
  settings!: Table<AppSettings, string>

  constructor() {
    super('PocketStudyDB')
    this.version(1).stores({
      subjects: 'id, order, updatedAt',
      blocks: 'id, subjectId, chapter, order, updatedAt',
      cards: 'id, subjectId, blockId, updatedAt',
      reviews: 'id, cardId, subjectId, reviewedAt',
      settings: 'id',
    })
  }
}

export const db = new PocketStudyDB()

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  grokUrl: 'https://grok.com/',
  grokCustomDirective:
    '请先用大白话直击核心直觉；如果涉及数学推导请用 GPT 级别的严谨步骤展开；如果概念抽象适合画图，请额外给一段可以直接发给 Gemini 生图的画图提示词；最后附一段【可贴回笔记的补充块】（可用 {{关键词}} 标出考点）。',
  theme: 'light',
  fontSize: 'md',
  githubSync: {
    owner: '',
    repo: '',
    branch: 'main',
    filePath: 'pocket-study-backup.json',
    token: '',
  },
  hasSeededDemo: false,
}

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('default')
  if (!existing) {
    await db.settings.put(DEFAULT_SETTINGS)
    return DEFAULT_SETTINGS
  }
  return {
    ...DEFAULT_SETTINGS,
    ...existing,
    githubSync: {
      ...DEFAULT_SETTINGS.githubSync,
      ...(existing.githubSync || {}),
    },
  }
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings()
  const next: AppSettings = {
    ...current,
    ...partial,
    id: 'default',
    githubSync: {
      ...current.githubSync,
      ...(partial.githubSync || {}),
    },
  }
  await db.settings.put(next)
  return next
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}
