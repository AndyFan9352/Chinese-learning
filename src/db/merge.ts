import type { BackupTables, DailyStat, DrillResult, SrsCard } from './types'

function byKey<T>(rows: T[], key: (r: T) => string): Map<string, T> {
  return new Map(rows.map((r) => [key(r), r]))
}

function mergeBy<T>(local: T[], incoming: T[], key: (r: T) => string, pick: (a: T, b: T) => T): T[] {
  const out = byKey(local, key)
  for (const r of incoming) {
    const k = key(r)
    const cur = out.get(k)
    out.set(k, cur ? pick(cur, r) : r)
  }
  return [...out.values()]
}

const newerEdit = <T extends { updatedAt: number }>(a: T, b: T) => (b.updatedAt > a.updatedAt ? b : a)

function moreStudied(a: SrsCard, b: SrsCard): SrsCard {
  const la = a.last_review ?? 0
  const lb = b.last_review ?? 0
  if (lb !== la) return lb > la ? b : a
  return b.reps > a.reps ? b : a
}

/** Same attempt on two devices: the one with fewer sentences left to fix is further along. */
function fewerMissed(a: DrillResult, b: DrillResult): DrillResult {
  return a.missed && b.missed && b.missed.length < a.missed.length ? b : a
}

function combineDay(a: DailyStat, b: DailyStat): DailyStat {
  return {
    day: a.day,
    reviews: Math.max(a.reviews, b.reviews),
    newCards: Math.max(a.newCards, b.newCards),
    readings: Math.max(a.readings ?? 0, b.readings ?? 0) || undefined,
    drills: Math.max(a.drills ?? 0, b.drills ?? 0) || undefined,
    goalMet: a.goalMet || b.goalMet,
    frozen: a.frozen || b.frozen || undefined,
  }
}

/**
 * Merge an imported backup into local data without losing progress:
 * - words/grammar: the most recently edited version wins
 * - SRS cards: the most recently reviewed version wins
 * - review history: union
 * - daily stats: per-day max (re-importing the same file never double-counts)
 * - settings: local settings are kept, except lastBackupAt takes the later value
 */
export function mergeTables(local: BackupTables, incoming: BackupTables): BackupTables {
  const settings = mergeBy(local.settings, incoming.settings, (r) => r.key, (a, b) => {
    if (a.key === 'lastBackupAt') return (Number(b.value) || 0) > (Number(a.value) || 0) ? b : a
    return a
  })
  return {
    words: mergeBy(local.words, incoming.words, (r) => r.id, newerEdit),
    grammar: mergeBy(local.grammar, incoming.grammar, (r) => r.id, newerEdit),
    cards: mergeBy(local.cards, incoming.cards, (r) => r.id, moreStudied),
    reviewLogs: mergeBy(local.reviewLogs, incoming.reviewLogs, (r) => r.id, (a) => a),
    dailyStats: mergeBy(local.dailyStats, incoming.dailyStats, (r) => r.day, combineDay),
    settings,
    readings: mergeBy(local.readings ?? [], incoming.readings ?? [], (r) => r.id, newerEdit),
    readingResults: mergeBy(local.readingResults ?? [], incoming.readingResults ?? [], (r) => r.id, (a) => a),
    drillResults: mergeBy(local.drillResults ?? [], incoming.drillResults ?? [], (r) => r.id, fewerMissed),
    bookmarks: mergeBy(local.bookmarks ?? [], incoming.bookmarks ?? [], (r) => r.id, newerEdit),
  }
}
