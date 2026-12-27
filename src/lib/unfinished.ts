import { useSyncExternalStore } from 'react'
import type { Marks } from './drillRun'

export type DrillPhase = 'typing' | 'wrong' | 'right' | 'shown'

/** The sentence being worked on: typed text, whether it was checked, tries and hint. */
export interface DrillDraft { typed: string; phase: DrillPhase; tries: number; hint: boolean }

export const EMPTY_DRAFT: DrillDraft = { typed: '', phase: 'typing', tries: 0, hint: false }

/** Place in an unfinished listening or fill-in lesson. */
export interface DrillPlace { queue: number[]; pos: number; marks: Marks; draft: DrillDraft; items: number; at: number }

type Answers = (number | boolean | null)[]
interface Store { drills: Record<string, DrillPlace>; readings: Record<string, Answers>; /** Sentence reached in each story. */ stories: Record<string, number> }

const KEY = 'unfinishedLessons'
const listeners = new Set<() => void>()
let cached: Store | null = null

function read(): Store {
  if (cached) return cached
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Store>
    cached = { drills: s.drills ?? {}, readings: s.readings ?? {}, stories: s.stories ?? {} }
  } catch { cached = { drills: {}, readings: {}, stories: {} } }
  return cached
}

function write(next: Store) {
  cached = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage full: kept until the app closes */ }
  listeners.forEach((l) => l())
}

function without<T>(all: Record<string, T>, keys: string[]): Record<string, T> {
  return Object.fromEntries(Object.entries(all).filter(([k]) => !keys.includes(k)))
}

/** A whole lesson and its wrong-sentences round are kept apart. */
const drillKey = (id: string, onlyWrong: boolean) => (onlyWrong ? `${id}:wrong` : id)

/** The saved place, unless nothing was done yet or the lesson has changed since. */
export function drillPlace(id: string, onlyWrong: boolean, items: number, store = read()): DrillPlace | undefined {
  const p = store.drills[drillKey(id, onlyWrong)]
  return p && p.items === items && p.pos < p.queue.length && p.queue.every((i) => i < items) ? p : undefined
}

export function saveDrillPlace(id: string, onlyWrong: boolean, place: DrillPlace) {
  const s = read()
  if (place.pos === 0 && !place.draft.typed && place.draft.phase === 'typing') {
    if (drillKey(id, onlyWrong) in s.drills) clearDrillPlace(id, onlyWrong)
    return
  }
  write({ ...s, drills: { ...s.drills, [drillKey(id, onlyWrong)]: place } })
}

/** Finishing the whole lesson also ends an older round of wrong sentences. */
export function clearDrillPlace(id: string, onlyWrong: boolean) {
  const s = read()
  write({ ...s, drills: without(s.drills, onlyWrong ? [drillKey(id, true)] : [id, drillKey(id, true)]) })
}

export const readingAnswers = (id: string): (number | boolean | undefined)[] => (read().readings[id] ?? []).map((a) => a ?? undefined)

export function saveReadingAnswers(id: string, answers: (number | boolean | undefined)[]) {
  const s = read()
  const readings = without(s.readings, [id])
  if (answers.some((a) => a !== undefined)) readings[id] = Array.from(answers, (a) => a ?? null)
  write({ ...s, readings })
}

/** The sentence to continue a story from (0 = the beginning). */
export const storyPlace = (id: string, lines: number, store = read()): number => {
  const at = store.stories[id] ?? 0
  return at < lines ? at : 0
}

export function saveStoryPlace(id: string, at: number) {
  const s = read()
  if ((s.stories[id] ?? 0) === at) return
  const stories = without(s.stories, [id])
  if (at > 0) stories[id] = at
  write({ ...s, stories })
}

/** Live view of the unfinished lessons, for the lists. */
export function useUnfinished(): Store {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, read)
}

/** For tests: forget the copy in memory, as when the app is closed. */
export function reloadUnfinished() { cached = null }
