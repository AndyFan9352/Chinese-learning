import { newId } from '../lib/id'
import { dayPoints } from '../lib/stats'
import { studyDay } from '../lib/studyDay'
import { setBookmark } from './bookmarks'
import { db } from './db'
import { getSettings } from './settings'
import { recordDeletion, requestSync } from './sync'
import type { LessonAudio, Reading, ReadingLine, ReadingQuestion, ReadingResult } from './types'

/** Built-in first by level and order, then the user's own, newest first. */
export function readingOrder(a: Reading, b: Reading): number {
  if (a.source !== b.source) return a.source === 'builtin' ? -1 : 1
  if (a.source === 'user') return b.createdAt - a.createdAt
  return (a.hsk ?? 9) - (b.hsk ?? 9) || (a.order ?? 999) - (b.order ?? 999)
}

/** Whether an answer (option index or true/false) is right. */
export function isRight(q: ReadingQuestion, given: number | boolean | undefined): boolean {
  return given !== undefined && given === q.answer
}

/**
 * Save a finished attempt. The first time a reading is finished on a study day
 * it also counts toward the daily goal (and so the streak).
 */
export async function finishReading(r: Reading, answers: (number | boolean | undefined)[], now = Date.now()): Promise<ReadingResult> {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const correct = r.questions.filter((q, i) => isRight(q, answers[i])).length
  const result: ReadingResult = { id: newId(), readingId: r.id, day, doneAt: now, correct, total: r.questions.length }
  await db.transaction('rw', db.readingResults, db.dailyStats, async () => {
    const firstToday = (await db.readingResults.where('day').equals(day).filter((x) => x.readingId === r.id).count()) === 0
    await db.readingResults.add(result)
    if (!firstToday) return
    const stat = await db.dailyStats.get(day)
    const next = { reviews: stat?.reviews ?? 0, newCards: stat?.newCards ?? 0, readings: (stat?.readings ?? 0) + 1, drills: stat?.drills }
    await db.dailyStats.put({ day, ...next, goalMet: (stat?.goalMet ?? false) || dayPoints(next) >= s.dailyGoal, frozen: stat?.frozen })
  })
  requestSync()
  return result
}

/** The reading suggested for today: the first built-in one never finished (or the one finished today). */
export async function suggestedReading(now = Date.now()): Promise<{ reading: Reading; doneToday: boolean } | null> {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const [all, results] = await Promise.all([db.readings.where('source').equals('builtin').toArray(), db.readingResults.toArray()])
  const ordered = all.sort(readingOrder)
  const today = results.filter((x) => x.day === day).sort((a, b) => a.doneAt - b.doneAt)[0]
  if (today) {
    const reading = await db.readings.get(today.readingId)
    if (reading) return { reading, doneToday: true }
  }
  const done = new Set(results.map((x) => x.readingId))
  const next = ordered.find((r) => !done.has(r.id))
  return next ? { reading: next, doneToday: false } : null
}

export interface ReadingInput {
  title: string
  topic: string
  hsk?: number
  lines: ReadingLine[]
  questions: ReadingQuestion[]
  tags: string[]
}

/** Split pasted text into lines. "Name: text" becomes a dialogue line. */
export function parseLines(zhText: string, viText: string): ReadingLine[] {
  const zh = zhText.split('\n').map((l) => l.trim()).filter(Boolean)
  const vi = viText.split('\n').map((l) => l.trim()).filter(Boolean)
  return zh.map((line, i) => {
    const m = line.match(/^([^：:，。！？\s]{1,6})[:：]\s*(.+)$/)
    const out: ReadingLine = m ? { speaker: m[1], zh: m[2] } : { zh: line }
    // A dialogue's Vietnamese may repeat the speaker ("Lan: ..."); drop it.
    if (vi[i]) out.vi = (m ? vi[i].replace(/^[^:：]{1,20}[:：]\s*/, '') : vi[i]) || vi[i]
    return out
  })
}

export function validateReading(r: ReadingInput): string[] {
  const errs: string[] = []
  if (!r.title.trim()) errs.push('Hãy nhập tiêu đề.')
  if (!r.lines.length) errs.push('Hãy dán nội dung bài đọc bằng tiếng Trung.')
  r.questions.forEach((q, i) => {
    if (!q.zh.trim()) errs.push(`Câu hỏi ${i + 1} chưa có nội dung.`)
    if (q.type === 'mc' && (q.options ?? []).filter((o) => o.trim()).length < 2) errs.push(`Câu hỏi ${i + 1} cần ít nhất 2 lựa chọn.`)
  })
  return errs
}

export async function saveReading(input: ReadingInput, existing?: Reading, now = Date.now()): Promise<Reading> {
  const r: Reading = {
    id: existing?.id ?? `user-${newId()}`,
    hsk: input.hsk,
    order: existing?.order,
    title: input.title.trim(),
    topic: input.topic.trim() || input.title.trim(),
    lines: input.lines,
    questions: input.questions.map((q) => (q.type === 'mc' ? { ...q, options: (q.options ?? []).map((o) => o.trim()).filter(Boolean) } : q)),
    keyWords: existing?.keyWords ?? [],
    grammar: existing?.grammar ?? [],
    tags: input.tags,
    source: existing?.source ?? 'user',
    edited: existing?.source === 'builtin' ? true : undefined,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await db.readings.put(r)
  requestSync()
  return r
}

export async function deleteReading(id: string) {
  await db.transaction('rw', db.readings, db.readingResults, async () => {
    await db.readings.delete(id)
    await db.readingResults.where('readingId').equals(id).delete()
  })
  await setBookmark('reading', id, false)
  recordDeletion('reading', id)
  requestSync()
}

let recordings: Promise<Record<string, LessonAudio>> | undefined

/**
 * The recording of a built-in reading. Kept out of the database, so that backups
 * and sync stay small. A reading whose text was changed has none.
 */
export async function readingAudio(r: Reading): Promise<LessonAudio | undefined> {
  if (r.source !== 'builtin' || r.edited) return undefined
  recordings ??= fetch('data/reading-audio.json').then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json() as Promise<Record<string, LessonAudio>>
  })
  try {
    const a = (await recordings)[r.id]
    return a && Object.keys(a.female.times).length === r.lines.length ? a : undefined
  } catch {
    recordings = undefined
    return undefined
  }
}
