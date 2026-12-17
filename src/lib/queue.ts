import type { ReviewLog, SrsCard, Word } from '../db/types'

/** Learning cards due within this window are shown now (like Anki's learn-ahead). */
export const LEARN_AHEAD_MS = 20 * 60_000

export interface DayCounts {
  newDone: number
  reviewsDone: number
}

/** New cards introduced and reviews done during one study day. */
export function countDay(logs: ReviewLog[]): DayCounts {
  let newDone = 0
  let reviewsDone = 0
  for (const l of logs) {
    if (l.stateBefore === 0) newDone++
    else if (l.stateBefore === 2) reviewsDone++
  }
  return { newDone, reviewsDone }
}

/** Order for introducing new words: user-added first, then HSK level, then most common. */
export function newWordOrder(a: Word, b: Word): number {
  const ua = a.source === 'user' ? 0 : 1
  const ub = b.source === 'user' ? 0 : 1
  return ua - ub || (a.hsk ?? 99) - (b.hsk ?? 99) || (b.freq ?? 0) - (a.freq ?? 0) || a.createdAt - b.createdAt || a.pinyin.localeCompare(b.pinyin)
}

export interface QueueInput {
  cards: SrsCard[]
  /** Words with no card yet, already in introduction order. */
  unseenWordIds: string[]
  now: number
  /** Start of the next study day (epoch ms). */
  dayEnd: number
  newLeft: number
  reviewsLeft: number
}

export type QueueItem = { kind: 'card'; card: SrsCard } | { kind: 'new'; itemType: 'word'; itemId: string }

export interface Queue {
  items: QueueItem[]
  learning: number
  review: number
  fresh: number
  /** Earliest learning card that is not due yet (for "come back at…"). */
  nextLearningAt?: number
}

/**
 * Build today's queue: learning cards due now, reviews due today (up to the
 * review limit), and new cards (up to the new limit) spread between reviews.
 */
export function buildQueue({ cards, unseenWordIds, now, dayEnd, newLeft, reviewsLeft }: QueueInput): Queue {
  const active = cards.filter((c) => !c.suspended)
  const learningAll = active.filter((c) => c.state === 1 || c.state === 3).sort((a, b) => a.due - b.due)
  const learningNow = learningAll.filter((c) => c.due <= now)
  const learningSoon = learningAll.filter((c) => c.due > now && c.due <= now + LEARN_AHEAD_MS)
  const learning = [...learningNow, ...learningSoon]
  const later = learningAll.find((c) => c.due > now + LEARN_AHEAD_MS && c.due < dayEnd)
  const reviews = active
    .filter((c) => c.state === 2 && c.due < dayEnd)
    .sort((a, b) => a.due - b.due)
    .slice(0, Math.max(0, reviewsLeft))
  const added = active.filter((c) => c.state === 0).sort((a, b) => a.due - b.due)
  const freshCount = Math.max(0, newLeft)
  const fresh: QueueItem[] = [
    ...added.map((card): QueueItem => ({ kind: 'card', card })),
    ...unseenWordIds.map((itemId): QueueItem => ({ kind: 'new', itemType: 'word', itemId })),
  ].slice(0, freshCount)

  // Spread new cards evenly through the reviews.
  const main: QueueItem[] = reviews.map((card) => ({ kind: 'card', card }))
  const mixed: QueueItem[] = []
  const step = fresh.length ? Math.max(1, Math.floor(main.length / fresh.length)) : Infinity
  let f = 0
  main.forEach((item, i) => {
    mixed.push(item)
    if ((i + 1) % step === 0 && f < fresh.length) mixed.push(fresh[f++])
  })
  while (f < fresh.length) mixed.push(fresh[f++])

  // Cards due now first; learning cards that are only "almost" due wait until the end,
  // so a card you just missed does not come straight back.
  const toItem = (card: SrsCard): QueueItem => ({ kind: 'card', card })
  return {
    items: [...learningNow.map(toItem), ...mixed, ...learningSoon.map(toItem)],
    learning: learning.length,
    review: reviews.length,
    fresh: fresh.length,
    nextLearningAt: later?.due,
  }
}
