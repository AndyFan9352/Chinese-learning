import type { SrsCard } from '../db/types'
import { scheduler, toFsrsCard } from './srs'

export interface MemoryInfo {
  stage: number
  label: string
  /** Estimated chance (0–100) of remembering right now; null before the first review. */
  percent: number | null
  color: string
}

const STAGES = [
  { label: 'Chưa học', color: 'bg-stone-200 text-stone-600 dark:bg-slate-800 dark:text-slate-300' },
  { label: 'Mới học', color: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' },
  { label: 'Ngắn hạn', color: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300' },
  { label: 'Đang nhớ', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  { label: 'Nhớ tốt', color: 'bg-lime-100 text-lime-700 dark:bg-lime-950 dark:text-lime-300' },
  { label: 'Thuộc lòng', color: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300' },
]

/**
 * Memory stage from FSRS stability (days until recall drops to 90%):
 * learning/relearning or < 1 day → Mới học, < 7 → Ngắn hạn, < 21 → Đang nhớ,
 * < 90 → Nhớ tốt, otherwise Thuộc lòng.
 */
export function memoryInfo(card?: SrsCard | null, now = Date.now()): MemoryInfo {
  if (!card || card.state === 0 || !card.last_review) return { stage: 0, percent: null, ...STAGES[0] }
  const s = card.stability
  const stage = card.state === 1 || card.state === 3 || s < 1 ? 1 : s < 7 ? 2 : s < 21 ? 3 : s < 90 ? 4 : 5
  const r = scheduler.get_retrievability(toFsrsCard(card), new Date(now), false)
  return { stage, percent: Math.round(Math.max(0, Math.min(1, r)) * 100), ...STAGES[stage] }
}
