import type { DailyStat, SrsCard } from '../db/types'
import { studyDay } from './studyDay'

const DAY = 86_400_000

/** A finished reading counts as this many cards toward the daily goal. */
export const READING_POINTS = 5

/** Progress toward the daily goal: cards answered plus finished readings. */
export function dayPoints(s: Pick<DailyStat, 'reviews' | 'readings'>): number {
  return s.reviews + READING_POINTS * (s.readings ?? 0)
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

export interface HeatCell {
  day: string
  reviews: number
  goalMet: boolean
  frozen: boolean
  future: boolean
}

/** Weeks (Monday first) ending with the current week, oldest first. */
export function heatmap(stats: DailyStat[], today: string, weeks: number, frozenDays: Set<string>): HeatCell[][] {
  const byDay = new Map(stats.map((s) => [s.day, s]))
  const first = addDays(weekStart(today), -7 * (weeks - 1))
  const cols: HeatCell[][] = []
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = []
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, w * 7 + i)
      const s = byDay.get(day)
      col.push({ day, reviews: s?.reviews ?? 0, goalMet: !!s?.goalMet, frozen: frozenDays.has(day), future: day > today })
    }
    cols.push(col)
  }
  return cols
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
