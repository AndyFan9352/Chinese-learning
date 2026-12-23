import type { DailyStat, SrsCard } from '../db/types'
import { studyDay } from './studyDay'

const DAY = 86_400_000

/** A finished reading counts as this many cards toward the daily goal. */
export const READING_POINTS = 5

/** Progress toward the daily goal: cards answered plus finished readings, listening and fill-in lessons. */
export function dayPoints(s: Pick<DailyStat, 'reviews' | 'readings' | 'drills'>): number {
  return s.reviews + READING_POINTS * ((s.readings ?? 0) + (s.drills ?? 0))
}

/** "YYYY-MM-DD" ± n days (calendar arithmetic, no time zone involved). */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10)
}

/** Monday of the week that contains `day`. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7 // 0 = Monday
  return addDays(day, -dow)
}

export interface Streak {
  current: number
  longest: number
  /** Days saved by a freeze (missed, but the streak kept going). */
  frozenDays: Set<string>
  /** Freezes left this week (0 or 1). */
  freezeLeft: number
  /** Today already counts toward the streak. */
  todayDone: boolean
}

/**
 * Replay study history day by day. A day counts when the daily goal was met.
 * Each week (Monday to Sunday) gives one freeze; it is used up automatically on
 * the first missed day of that week while a streak is running. Freezes do not
 * carry over to the next week. Today never breaks the streak: it only adds to
 * it once the goal is met.
 */
export function computeStreak(stats: Pick<DailyStat, 'day' | 'goalMet'>[], today: string): Streak {
  const met = new Set(stats.filter((s) => s.goalMet).map((s) => s.day))
  const frozenDays = new Set<string>()
  const days = [...met].filter((d) => d < today).sort()
  let streak = 0
  let longest = 0
  let freeze = 1
  let week = ''
  if (days.length) {
    for (let d = days[0]; d < today; d = addDays(d, 1)) {
      const w = weekStart(d)
      if (w !== week) { week = w; freeze = 1 }
      if (met.has(d)) {
        streak++
        longest = Math.max(longest, streak)
      } else if (streak > 0 && freeze > 0) {
        freeze--
        frozenDays.add(d)
      } else {
        streak = 0
      }
    }
  }
  if (weekStart(today) !== week) freeze = 1
  const todayDone = met.has(today)
  if (todayDone) {
    streak++
    longest = Math.max(longest, streak)
  }
  return { current: streak, longest, frozenDays, freezeLeft: freeze, todayDone }
}

export interface DayCell {
  day: string
  reviews: number
  readings: number
  drills: number
  goalMet: boolean
  frozen: boolean
  future: boolean
}

/** "YYYY-MM" shifted by n months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const t = y * 12 + (m - 1) + n
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/**
 * Month calendar for "YYYY-MM": rows of 7 (Monday first), with null for the
 * padding before the 1st and after the last day.
 */
export function monthGrid(stats: DailyStat[], month: string, today: string, frozenDays: Set<string>): (DayCell | null)[][] {
  const byDay = new Map(stats.map((s) => [s.day, s]))
  const first = `${month}-01`
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7
  const cells: (DayCell | null)[] = Array(lead).fill(null)
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) {
    const s = byDay.get(d)
    cells.push({
      day: d,
      reviews: s?.reviews ?? 0,
      readings: s?.readings ?? 0,
      drills: s?.drills ?? 0,
      goalMet: !!s?.goalMet,
      frozen: frozenDays.has(d),
      future: d > today,
    })
  }
  while (cells.length % 7) cells.push(null)
  const rows: (DayCell | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  return rows
}

/** Cards due on each of the next `days` study days (overdue cards count for today). */
export function forecast(cards: SrsCard[], now: number, startHour: number, days: number): { day: string; count: number }[] {
  const today = studyDay(now, startHour)
  const out = Array.from({ length: days }, (_, i) => ({ day: addDays(today, i), count: 0 }))
  const index = new Map(out.map((o, i) => [o.day, i]))
  for (const c of cards) {
    if (c.state === 0 || c.suspended) continue
    const d = c.due <= now ? today : studyDay(c.due, startHour)
    const i = index.get(d)
    if (i !== undefined) out[i].count++
  }
  return out
}
