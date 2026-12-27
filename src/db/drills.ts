import { newId } from '../lib/id'
import { dayPoints } from '../lib/stats'
import { studyDay } from '../lib/studyDay'
import { db } from './db'
import { getSettings } from './settings'
import { requestSync } from './sync'
import type { ClozeItem, Drill, DrillKind, DrillResult, LessonKind, ListenItem } from './types'

export const itemText = (it: ListenItem | ClozeItem) => ('zh' in it ? it.zh : it.before + it.answer + it.after)

export const DRILL_PATH = { listen: '/listen', cloze: '/cloze' } as const
export const DRILL_NAME = { listen: 'Nghe chép', cloze: 'Điền từ' } as const

const FILES: Record<DrillKind, string> = { listen: 'data/hsk-listening.json', cloze: 'data/hsk-cloze.json' }
const cache = new Map<DrillKind, Promise<Drill[]>>()

/** Built-in lessons ship as JSON next to the app (cached offline by the service worker). */
export function loadDrills(kind: DrillKind): Promise<Drill[]> {
  let p = cache.get(kind)
  if (!p) {
    p = fetch(FILES[kind]).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<Drill[]>
    })
    p.catch(() => cache.delete(kind))
    cache.set(kind, p)
  }
  return p
}

export async function getDrill(kind: DrillKind, id: string): Promise<Drill | undefined> {
  return (await loadDrills(kind)).find((d) => d.id === id)
}

/** For tests: use these lessons instead of fetching. */
export function setDrillsForTest(kind: DrillKind, drills: Drill[]) {
  cache.set(kind, Promise.resolve(drills))
}

/** Best result per lesson. */
export function bestDrillScores(results: DrillResult[]): Map<string, DrillResult> {
  const m = new Map<string, DrillResult>()
  for (const r of results) {
    const cur = m.get(r.drillId)
    if (!cur || r.correct / (r.total || 1) > cur.correct / (cur.total || 1)) m.set(r.drillId, r)
  }
  return m
}

/** Newest result per lesson. */
export function latestDrillResults(results: DrillResult[]): Map<string, DrillResult> {
  const m = new Map<string, DrillResult>()
  for (const r of results) {
    const cur = m.get(r.drillId)
    if (!cur || r.doneAt > cur.doneAt) m.set(r.drillId, r)
  }
  return m
}

/** What is left to fix in a lesson: 'unknown' when an old result did not record which sentences were wrong. */
export function wrongLeft(latest?: DrillResult, best?: DrillResult): number | 'unknown' {
  if (!latest) return 0
  if (latest.missed) return latest.missed.length
  const top = best ?? latest
  return top.correct < top.total ? 'unknown' : 0
}

/** After redoing only the wrong sentences: keep the score, remember what is still wrong. */
export async function updateMissed(resultId: string, missed: number[]) {
  await db.drillResults.update(resultId, { missed })
  requestSync()
}

/**
 * Save a finished lesson. The first time a lesson is finished on a study day it
 * counts toward the daily goal like a reading (READING_POINTS).
 */
export function finishDrill(d: Drill, correct: number, missed: number[] = [], now = Date.now()): Promise<DrillResult> {
  return finishLesson(d.id, d.kind, d.items.length, correct, missed, now)
}

/** The same for any lesson kept in drillResults. */
export async function finishLesson(id: string, kind: LessonKind, total: number, correct: number, missed: number[] = [], now = Date.now()): Promise<DrillResult> {
  const s = await getSettings()
  const day = studyDay(now, s.dayStartHour)
  const result: DrillResult = { id: newId(), drillId: id, kind, day, doneAt: now, correct, total, missed }
  await db.transaction('rw', db.drillResults, db.dailyStats, async () => {
    const firstToday = (await db.drillResults.where('day').equals(day).filter((x) => x.drillId === id).count()) === 0
    await db.drillResults.add(result)
    if (!firstToday) return
    const stat = await db.dailyStats.get(day)
    const next = { reviews: stat?.reviews ?? 0, newCards: stat?.newCards ?? 0, readings: stat?.readings, drills: (stat?.drills ?? 0) + 1 }
    await db.dailyStats.put({ day, ...next, goalMet: (stat?.goalMet ?? false) || dayPoints(next) >= s.dailyGoal, frozen: stat?.frozen })
  })
  requestSync()
  return result
}
