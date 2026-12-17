import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs'
import type { SrsCard } from '../db/types'

export const scheduler = fsrs({ enable_fuzz: true })

export function toFsrsCard(c: SrsCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  }
}

export function fromFsrsCard(base: Pick<SrsCard, 'id' | 'itemType' | 'itemId' | 'suspended'>, c: Card): SrsCard {
  return {
    ...base,
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review?.getTime(),
  }
}

export function newCard(itemType: SrsCard['itemType'], itemId: string, now = Date.now()): SrsCard {
  return fromFsrsCard({ id: `${itemType}:${itemId}`, itemType, itemId }, createEmptyCard(new Date(now)))
}

export type Grade = 1 | 2 | 3 | 4

export function schedule(card: SrsCard, grade: Grade, now = Date.now()): SrsCard {
  const { card: next } = scheduler.next(toFsrsCard(card), new Date(now), grade as Rating.Again)
  return fromFsrsCard(card, next)
}

/** Due time for each rating, for the labels under the buttons. */
export function previewDue(card: SrsCard, now = Date.now()): Record<Grade, number> {
  const p = scheduler.repeat(toFsrsCard(card), new Date(now))
  return {
    1: p[Rating.Again].card.due.getTime(),
    2: p[Rating.Hard].card.due.getTime(),
    3: p[Rating.Good].card.due.getTime(),
    4: p[Rating.Easy].card.due.getTime(),
  }
}

/** "1 phút", "10 phút", "3 ngày", "2,5 tháng"… */
export function formatInterval(ms: number): string {
  const min = ms / 60_000
  if (min < 60) return `${Math.max(1, Math.round(min))} phút`
  const h = min / 60
  if (h < 24) return `${Math.round(h)} giờ`
  const d = h / 24
  if (d < 30) return `${Math.round(d)} ngày`
  const mo = d / 30.4
  if (mo < 12) return `${mo < 10 ? mo.toFixed(1).replace('.', ',').replace(',0', '') : Math.round(mo)} tháng`
  const y = d / 365
  return `${y.toFixed(1).replace('.', ',').replace(',0', '')} năm`
}
