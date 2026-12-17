import { newId } from '../lib/id'
import { buildQueue, countDay, newWordOrder, type Queue } from '../lib/queue'
import { newCard, schedule, type Grade } from '../lib/srs'
import { studyDay, studyDayStart } from '../lib/studyDay'
import { db } from './db'
import { getSettings } from './settings'
import type { DailyStat, ReviewLog, SrsCard } from './types'

const DAY = 86_400_000

export async function loadQueue(now = Date.now()): Promise<Queue & { newDone: number; reviewsDone: number; doneToday: number; goal: number }> {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const dayEnd = studyDayStart(now, s.dayStartHour) + DAY
  const [cards, words, logs, stat] = await Promise.all([
    db.cards.where('itemType').equals('word').toArray(),
    db.words.toArray(),
    db.reviewLogs.where('day').equals(day).toArray(),
    db.dailyStats.get(day),
  ])
  const carded = new Set(cards.map((c) => c.itemId))
  const unseen = words.filter((w) => !carded.has(w.id)).sort(newWordOrder).map((w) => w.id)
  const { newDone, reviewsDone } = countDay(logs)
  const q = buildQueue({
    cards,
    unseenWordIds: unseen,
    now,
    dayEnd,
    newLeft: s.newPerDay - newDone,
    reviewsLeft: s.reviewsPerDay - reviewsDone,
  })
  return { ...q, newDone, reviewsDone, doneToday: stat?.reviews ?? 0, goal: s.dailyGoal }
}

export interface Undo {
  before: SrsCard | null
  logId: string
  day: string
  stat: DailyStat | undefined
}

/** Record one answer: reschedule the card, log it, and update today's stats. */
export async function answer(card: SrsCard, grade: Grade, durationMs?: number, now = Date.now()): Promise<Undo> {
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
      goalMet: (stat?.goalMet ?? false) || reviews >= s.dailyGoal,
      frozen: stat?.frozen,
    })
    undo = { before, logId: log.id, day, stat }
  })
  return undo
}

export async function undoAnswer(u: Undo, cardId: string) {
  await db.transaction('rw', db.cards, db.reviewLogs, db.dailyStats, async () => {
    if (u.before) await db.cards.put(u.before)
    else await db.cards.delete(cardId)
    await db.reviewLogs.delete(u.logId)
    if (u.stat) await db.dailyStats.put(u.stat)
    else await db.dailyStats.delete(u.day)
  })
}

/** A brand-new card for a word that has none yet (not saved until answered). */
export function cardForWord(wordId: string, now = Date.now()): SrsCard {
  return newCard('word', wordId, now)
}

/** Put a word at the front of the new-card queue (from the word page). */
export async function addWordToStudy(wordId: string) {
  const id = `word:${wordId}`
  if (await db.cards.get(id)) return
  const c = newCard('word', wordId)
  c.due = 0 // earliest among added cards → introduced first
  await db.cards.put(c)
}
