export type SourceAI = 'Grok' | 'GPT' | 'Gemini' | 'Claude' | 'DeepSeek' | '混合AI' | '手写'

export type CardType = 'block' | 'qa' | 'cloze'

export type ThemeMode = 'light' | 'sepia' | 'dark'

export interface Subject {
  id: string
  name: string
  description: string
  color: string
  icon: string
  /** Target memory retention rate for this subject's FSRS scheduler (0.75 - 0.97) */
  desiredRetention: number
  /** Daily new card limit hint */
  dailyNewLimit: number
  order: number
  createdAt: number
  updatedAt: number
  deleted?: boolean
}

export interface BlockImage {
  id: string
  dataUrl: string
  caption?: string
  source?: string
}

export interface KnowledgeBlock {
  id: string
  subjectId: string
  chapter: string
  title: string
  content: string
  /** Optional rich HTML snapshot (e.g. exported Cursor Canvas / interactive diagram page) */
  htmlSnapshot?: string
  tags: string[]
  sourceAI: SourceAI
  images: BlockImage[]
  /** Extra notes appended from Grok/GPT explanations */
  grokNotes: {
    id: string
    question: string
    answer: string
    createdAt: number
  }[]
  order: number
  isPinned?: boolean
  createdAt: number
  updatedAt: number
  deleted?: boolean
}

/** Serialized FSRS-7 card fields stored safely in IndexedDB / JSON */
export interface SerializedFSRSCard {
  cardId: string
  dueAt: string
  lastReviewAt: string | null
  state: number
  scheduleStatus: 'new' | 'learning' | 'review' | 'relearning'
  stability: number
  stabilityFast: number
  difficulty: number
  reps: number
  lapses: number
  scheduledDays: number
  learningStep: number
}

export interface Flashcard {
  id: string
  subjectId: string
  blockId?: string
  type: CardType
  /** Front prompt / question / cloze template */
  front: string
  /** Back answer / full markdown explanation */
  back: string
  hint?: string
  fsrs: SerializedFSRSCard
  createdAt: number
  updatedAt: number
  deleted?: boolean
}

export interface ReviewRecord {
  id: string
  cardId: string
  subjectId: string
  rating: number
  reviewedAt: number
}

export interface GitHubSyncConfig {
  owner: string
  repo: string
  branch: string
  filePath: string
  token: string
  lastSyncAt?: number
}

export interface AppSettings {
  id: string // always 'default'
  grokUrl: string
  grokCustomDirective: string
  theme: ThemeMode
  fontSize: 'sm' | 'md' | 'lg'
  githubSync: GitHubSyncConfig
  hasSeededDemo: boolean
}

export interface ExportBundle {
  version: number
  exportedAt: number
  subjects: Subject[]
  blocks: KnowledgeBlock[]
  cards: Flashcard[]
  reviews: ReviewRecord[]
}
