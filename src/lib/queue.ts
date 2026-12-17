import type { GrammarPoint, ItemType, ReviewLog, SrsCard, Word } from '../db/types'

/** Learning cards due within this window are shown now (like Anki's learn-ahead). */
export const LEARN_AHEAD_MS = 20 * 60_000

export interface DayCounts {
  /** New words introduced. */
  newDone: number
  /** New grammar points introduced. */
  newGrammarDone: number
  reviewsDone: number
}

/** New cards introduced and reviews done during one study day. */
export function countDay(logs: ReviewLog[]): DayCounts {
  let newDone = 0
  let newGrammarDone = 0
  let reviewsDone = 0
  for (const l of logs) {
    if (l.stateBefore === 0) {
      if (l.cardId.startsWith('grammar:')) newGrammarDone++
      else newDone++
    } else if (l.stateBefore === 2) reviewsDone++
  }
  return { newDone, newGrammarDone, reviewsDone }
}

/** Order for introducing new words: user-added first, then HSK level, then most common. */
export function newWordOrder(a: Word, b: Word): number {
  const ua = a.source === 'user' ? 0 : 1
  const ub = b.source === 'user' ? 0 : 1
  return ua - ub || (a.hsk ?? 99) - (b.hsk ?? 99) || (b.freq ?? 0) - (a.freq ?? 0) || a.createdAt - b.createdAt || a.pinyin.localeCompare(b.pinyin)
}

/** Order for introducing grammar: user-added first, then HSK level, then lesson order. */
export function newGrammarOrder(a: GrammarPoint, b: GrammarPoint): number {
  const ua = a.source === 'user' ? 0 : 1
  const ub = b.source === 'user' ? 0 : 1
  return ua - ub || (a.hsk ?? 99) - (b.hsk ?? 99) || (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title)
}

/** A new grammar point every this many new words. */
const GRAMMAR_EVERY = 4

export interface QueueInput {
  cards: SrsCard[]
  /** Words with no card yet, already in introduction order. */
  unseenWordIds: string[]
  /** Grammar points with no card yet, already in introduction order. */
  unseenGrammarIds?: string[]
  now: number
  /** Start of the next study day (epoch ms). */
  dayEnd: number
  newLeft: number
  grammarNewLeft?: number
  reviewsLeft: number
  /** New words and grammar points already introduced today (keeps grammar spacing steady). */
  wordsDone?: number
  grammarDone?: number
}

export type QueueItem = { kind: 'card'; card: SrsCard } | { kind: 'new'; itemType: ItemType; itemId: string }

export function itemKey(i: QueueItem): string {
  return i.kind === 'card' ? i.card.id : `${i.itemType}:${i.itemId}`
}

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
export function buildQueue({ cards, unseenWordIds, unseenGrammarIds = [], now, dayEnd, newLeft, grammarNewLeft = 0, reviewsLeft, wordsDone = 0, grammarDone = 0 }: QueueInput): Queue {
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
  const freshOf = (type: ItemType, unseen: string[], left: number): QueueItem[] =>
    [
      ...added.filter((c) => c.itemType === type).map((card): QueueItem => ({ kind: 'card', card })),
      ...unseen.map((itemId): QueueItem => ({ kind: 'new', itemType: type, itemId })),
    ].slice(0, Math.max(0, left))
  const freshWords = freshOf('word', unseenWordIds, newLeft)
  const freshGrammar = freshOf('grammar', unseenGrammarIds, grammarNewLeft)
  // A grammar point after every few new words of the day (counting words already done).
  const fresh: QueueItem[] = []
  let gi = 0
  const wordsBefore = (k: number) => GRAMMAR_EVERY * (grammarDone + k + 1) - wordsDone
  freshWords.forEach((w, i) => {
    while (gi < freshGrammar.length && wordsBefore(gi) <= i) fresh.push(freshGrammar[gi++])
    fresh.push(w)
  })
  while (gi < freshGrammar.length) fresh.push(freshGrammar[gi++])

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
