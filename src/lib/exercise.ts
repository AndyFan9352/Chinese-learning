import type { Exercise, GrammarPoint } from '../db/types'

/** Small seeded random generator so a card shows the same shuffle until it is answered. */
export function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Exercise for this review: rotates through the point's exercises as reviews go on. */
export function pickExercise(g: GrammarPoint, reps: number): Exercise | undefined {
  if (!g.exercises.length) return undefined
  return g.exercises[reps % g.exercises.length]
}

/** Common function words used as wrong choices when an exercise has none of its own. */
const FALLBACK = ['了', '的', '是', '在', '不', '没', '很', '吗', '呢', '吧', '也', '都', '着', '过']

/** The answer plus three wrong choices, shuffled. */
export function fillChoices(ex: Exercise, seed: string): string[] {
  const answer = String(ex.answer)
  const rand = rng(seed)
  let wrong = (ex.options ?? []).filter((o) => o && o !== answer)
  if (wrong.length < 3) {
    const extra = shuffle(FALLBACK.filter((f) => f !== answer && !wrong.includes(f)), rand)
    wrong = [...wrong, ...extra].slice(0, 3)
  }
  return shuffle([answer, ...wrong.slice(0, 3)], rand)
}

/** Tokens in a shuffled order that is not already the right answer. */
export function scrambledTokens(tokens: string[], seed: string): { id: number; text: string }[] {
  const items = tokens.map((text, id) => ({ id, text }))
  if (items.length < 2) return items
  const rand = rng(seed)
  const right = tokens.join('')
  for (let tries = 0; tries < 10; tries++) {
    const s = shuffle(items, rand)
    if (s.map((t) => t.text).join('') !== right) return s
  }
  return [...items.slice(1), items[0]]
}

/** Right if the picked tokens spell the answer (tokens that repeat may be swapped). */
export function checkOrder(picked: string[], answer: string[]): boolean {
  return picked.join('') === answer.join('')
}

/** The whole sentence with the blank filled in. */
export function solvedSentence(ex: Exercise): string {
  return ex.type === 'fill' ? ex.prompt.replace('___', String(ex.answer)) : ex.prompt
}
