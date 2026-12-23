import { requestSync } from './sync'
import { newId } from '../lib/id'
import { buildQueue, countDay, newGrammarOrder, newWordOrder, type Queue } from '../lib/queue'
import { newCard, schedule, type Grade } from '../lib/srs'
import { studyDay, studyDayStart } from '../lib/studyDay'
import { db } from './db'
import { dayPoints } from '../lib/stats'
import { getSettings } from './settings'
import type { DailyStat, ItemType, ReviewLog, SrsCard } from './types'

const DAY = 86_400_000

export type LoadedQueue = Queue & { newDone: number; newGrammarDone: number; reviewsDone: number; doneToday: number; goal: number }

export async function loadQueue(now = Date.now()): Promise<LoadedQueue> {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const dayEnd = studyDayStart(now, s.dayStartHour) + DAY
  const [allCards, words, grammar, logs, stat] = await Promise.all([
    db.cards.toArray(),
    db.words.toArray(),
    db.grammar.toArray(),
    db.reviewLogs.where('day').equals(day).toArray(),
    db.dailyStats.get(day),
  ])
  // Skip cards whose word or grammar point was deleted, and grammar with nothing to practise.
  const wordIds = new Set(words.map((w) => w.id))
  const practicable = new Set(grammar.filter((g) => g.exercises.length > 0).map((g) => g.id))
  const cards = allCards.filter((c) => (c.itemType === 'word' ? wordIds.has(c.itemId) : practicable.has(c.itemId)))
  const carded = new Set(cards.map((c) => c.id))
  const unseen = words.filter((w) => !carded.has(`word:${w.id}`)).sort(newWordOrder).map((w) => w.id)
  const unseenGrammar = grammar
    .filter((g) => practicable.has(g.id) && !carded.has(`grammar:${g.id}`))
    .sort(newGrammarOrder)
    .map((g) => g.id)
  const { newDone, newGrammarDone, reviewsDone } = countDay(logs)
  const q = buildQueue({
    cards,
    unseenWordIds: unseen,
    unseenGrammarIds: unseenGrammar,
    now,
    dayEnd,
    newLeft: s.newPerDay + extraNewToday(day) - newDone,
    grammarNewLeft: s.grammarNewPerDay - newGrammarDone,
    reviewsLeft: s.reviewsPerDay - reviewsDone,
    wordsDone: newDone,
    grammarDone: newGrammarDone,
  })
  return { ...q, newDone, newGrammarDone, reviewsDone, doneToday: stat ? dayPoints(stat) : 0, goal: s.dailyGoal }
}

export interface Undo {
  before: SrsCard | null
  logId: string
  day: string
  stat: DailyStat | undefined
}

/** Record one answer: reschedule the card, log it, and update today's stats. */
export async function answer(card: SrsCard, grade: Grade, durationMs?: number, now = Date.now()): Promise<Undo> {
  requestSync()
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const next = schedule(card, grade, now)
  const log: ReviewLog = { id: newId(), cardId: card.id, rating: grade, reviewedAt: now, day, stateBefore: card.state, durationMs }
  let undo!: Undo
  await db.transaction('rw', db.cards, db.reviewLogs, db.dailyStats, async () => {
    const before = (await db.cards.get(card.id)) ?? null
    const stat = await db.dailyStats.get(day)
    const reviews = (stat?.reviews ?? 0) + 1
    await db.cards.put(next)
    await db.reviewLogs.add(log)
    await db.dailyStats.put({
      day,
      reviews,
      newCards: (stat?.newCards ?? 0) + (card.state === 0 ? 1 : 0),
      goalMet: (stat?.goalMet ?? false) || dayPoints({ reviews, readings: stat?.readings, drills: stat?.drills }) >= s.dailyGoal,
      frozen: stat?.frozen,
      readings: stat?.readings,
      drills: stat?.drills,
    })
    undo = { before, logId: log.id, day, stat }
  })
  return undo
}

export async function undoAnswer(u: Undo, cardId: string) {
  requestSync()
  await db.transaction('rw', db.cards, db.reviewLogs, db.dailyStats, async () => {
    if (u.before) await db.cards.put(u.before)
    else await db.cards.delete(cardId)
    await db.reviewLogs.delete(u.logId)
    if (u.stat) await db.dailyStats.put(u.stat)
    else await db.dailyStats.delete(u.day)
  })
}

/** A brand-new card for an item that has none yet (not saved until answered). */
export function cardFor(itemType: ItemType, itemId: string, now = Date.now()): SrsCard {
  return newCard(itemType, itemId, now)
}

export function cardForWord(wordId: string, now = Date.now()): SrsCard {
  return cardFor('word', wordId, now)
}

/** Put an item at the front of its new-card queue (from the word or grammar page). */
export async function addToStudy(itemType: ItemType, itemId: string) {
  const id = `${itemType}:${itemId}`
  if (await db.cards.get(id)) return
  const c = newCard(itemType, itemId)
  c.due = 0 // earliest among added cards → introduced first
  await db.cards.put(c)
}

export const LEARN_NOW_COUNT = 10
const EXTRA_KEY = 'extraNew'

/** New words added today with "Học ngay", on top of the daily new-word limit. */
export function extraNewToday(day: string): number {
  try {
    const v = JSON.parse(localStorage.getItem(EXTRA_KEY) ?? 'null') as { day: string; n: number } | null
    return v?.day === day ? v.n : 0
  } catch { return 0 }
}

/**
 * "Học ngay": queue these words first, in this order, and raise today's new-word
 * limit by their number so they can be studied right away.
 */
export async function learnNow(wordIds: string[], now = Date.now()) {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const existing = new Set((await db.cards.bulkGet(wordIds.map((id) => `word:${id}`))).filter((c) => !!c).map((c) => c!.itemId))
  const fresh = wordIds.filter((id) => !existing.has(id))
  const first = Math.min(0, ...(await db.cards.where('state').equals(0).toArray()).map((c) => c.due)) - fresh.length - 1
  await db.cards.bulkPut(fresh.map((id, i) => ({ ...newCard('word', id, now), due: first + i })))
  try { localStorage.setItem(EXTRA_KEY, JSON.stringify({ day, n: extraNewToday(day) + fresh.length })) } catch { /* private mode */ }
}

export function addWordToStudy(wordId: string) {
  return addToStudy('word', wordId)
}
