import { DefaultScheduler, Rating, type DefaultSchedulerCard, type Grade } from 'ts-fsrs'
import type { SerializedFSRSCard } from '../types'

type SchedulerInstance = Awaited<ReturnType<typeof DefaultScheduler<'FSRS-7'>>>

const schedulerCache = new Map<string, Promise<SchedulerInstance>>()

export function getSchedulerForRetention(desiredRetention = 0.9): Promise<SchedulerInstance> {
  const clamped = Math.min(0.97, Math.max(0.75, Number(desiredRetention.toFixed(2))))
  const key = String(clamped)
  const cached = schedulerCache.get(key)
  if (cached) return cached

  const promise = DefaultScheduler({
    version: 'FSRS-7',
    desiredRetention: clamped,
    enableShortTerm: true,
    learningSteps: ['1m', '10m'],
    relearningSteps: ['10m'],
    enableFuzz: true,
    maximumInterval: 3650,
  })
  schedulerCache.set(key, promise)
  return promise
}

export function serializeCard(card: DefaultSchedulerCard<'FSRS-7'>): SerializedFSRSCard {
  return {
    cardId: String(card.cardId),
    dueAt: card.dueAt.toISOString(),
    lastReviewAt: card.lastReviewAt ? card.lastReviewAt.toISOString() : null,
    state: Number(card.state),
    scheduleStatus: card.scheduleStatus,
    stability: Number(card.stability),
    stabilityFast: Number(card.stabilityFast),
    difficulty: Number(card.difficulty),
    reps: Number(card.reps),
    lapses: Number(card.lapses),
    scheduledDays: Number(card.scheduledDays),
    learningStep: Number(card.learningStep),
  }
}

export function deserializeCard(data: SerializedFSRSCard): DefaultSchedulerCard<'FSRS-7'> {
  return {
    cardId: data.cardId,
    dueAt: new Date(data.dueAt),
    lastReviewAt: data.lastReviewAt ? new Date(data.lastReviewAt) : null,
    state: data.state,
    scheduleStatus: data.scheduleStatus,
    stability: data.stability,
    stabilityFast: data.stabilityFast,
    difficulty: data.difficulty,
    reps: data.reps,
    lapses: data.lapses,
    scheduledDays: data.scheduledDays,
    learningStep: data.learningStep,
  } as DefaultSchedulerCard<'FSRS-7'>
}

export async function createNewFSRSCard(
  desiredRetention = 0.9,
  now = new Date()
): Promise<SerializedFSRSCard> {
  const scheduler = await getSchedulerForRetention(desiredRetention)
  const card = scheduler.newCard({ now })
  return serializeCard(card)
}

export interface PreviewOption {
  grade: Grade
  label: string
  intervalText: string
  nextDueAt: Date
  colorClass: string
}

export function formatIntervalMs(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} 小时`
  const days = Math.round(ms / (24 * 3600 * 1000))
  if (days < 30) return `${days} 天`
  if (days < 365) return `${(days / 30).toFixed(1).replace(/\.0$/, '')} 个月`
  return `${(days / 365).toFixed(1).replace(/\.0$/, '')} 年`
}

const GRADE_META: Record<Grade, { label: string; colorClass: string }> = {
  [Rating.Again]: {
    label: '重来',
    colorClass: 'bg-rose-500/12 text-rose-600 border-rose-500/30 hover:bg-rose-500/20',
  },
  [Rating.Hard]: {
    label: '困难',
    colorClass: 'bg-amber-500/12 text-amber-600 border-amber-500/30 hover:bg-amber-500/20',
  },
  [Rating.Good]: {
    label: '良好',
    colorClass: 'bg-emerald-500/12 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20',
  },
  [Rating.Easy]: {
    label: '简单',
    colorClass: 'bg-sky-500/12 text-sky-600 border-sky-500/30 hover:bg-sky-500/20',
  },
}

export async function previewFSRSCard(
  serialized: SerializedFSRSCard,
  desiredRetention = 0.9,
  now = new Date()
): Promise<PreviewOption[]> {
  const scheduler = await getSchedulerForRetention(desiredRetention)
  const card = deserializeCard(serialized)
  const items = [...scheduler.preview({ card, now })]
  return items.map((item) => {
    const grade = item.grade as Grade
    const diffMs = item.card.dueAt.getTime() - now.getTime()
    return {
      grade,
      label: GRADE_META[grade].label,
      colorClass: GRADE_META[grade].colorClass,
      intervalText: formatIntervalMs(diffMs),
      nextDueAt: item.card.dueAt,
    }
  })
}

export async function reviewFSRSCard(
  serialized: SerializedFSRSCard,
  grade: Grade,
  desiredRetention = 0.9,
  now = new Date()
): Promise<SerializedFSRSCard> {
  const scheduler = await getSchedulerForRetention(desiredRetention)
  const card = deserializeCard(serialized)
  const result = scheduler.review({ card, grade, now })
  return serializeCard(result.card)
}

export function isCardDue(fsrs: SerializedFSRSCard, now = new Date()): boolean {
  return new Date(fsrs.dueAt).getTime() <= now.getTime()
}

export function getCardStatusLabel(fsrs: SerializedFSRSCard): string {
  switch (fsrs.scheduleStatus) {
    case 'new':
      return '新卡片'
    case 'learning':
      return '学习中'
    case 'relearning':
      return '重学中'
    case 'review':
      return '复习中'
    default:
      return '新卡片'
  }
}

export { Rating }
export type { Grade }
