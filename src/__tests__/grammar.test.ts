import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { addToStudy, answer, cardFor, loadQueue } from '../db/review'
import type { Exercise, GrammarPoint, Word } from '../db/types'
import { checkOrder, fillChoices, pickExercise, scrambledTokens, solvedSentence } from '../lib/exercise'
import { buildQueue, countDay, itemKey } from '../lib/queue'

const fill: Exercise = { id: 'f', type: 'fill', prompt: '她___中国人。', answer: '是', options: ['在', '很', '吗'] }
const order: Exercise = { id: 'o', type: 'order', prompt: '他是我朋友。', answer: ['他', '是', '我', '朋友'] }
const point = (id: string, hsk = 1, n = 1, exercises: Exercise[] = [fill, order]): GrammarPoint => ({
  id, hsk, order: n, title: id, pattern: '', explanation: '', examples: [], exercises, tags: [], source: 'builtin',
} as GrammarPoint)
const word = (id: string): Word => ({ id, hanzi: id, pinyin: 'a', meaningVi: 'x', hsk: 1, freq: 3, tags: [], examples: [], source: 'hsk', createdAt: 0, updatedAt: 0 })

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('exercises', () => {
  it('offers the answer among four stable, shuffled choices', () => {
    const a = fillChoices(fill, 's1')
    expect(a).toHaveLength(4)
    expect(a.slice().sort()).toEqual(['吗', '在', '很', '是'].sort())
    expect(fillChoices(fill, 's1')).toEqual(a)
  })
  it('makes up wrong choices when an exercise has none', () => {
    const c = fillChoices({ ...fill, options: undefined }, 'x')
    expect(c).toHaveLength(4)
    expect(new Set(c).size).toBe(4)
    expect(c).toContain('是')
  })
  it('never starts a reorder already solved', () => {
    for (let i = 0; i < 30; i++) {
      const t = scrambledTokens(order.answer as string[], 'seed' + i)
      expect(t.map((x) => x.text).join('')).not.toBe('他是我朋友')
      expect(t).toHaveLength(4)
    }
  })
  it('checks answers and builds the solved sentence', () => {
    expect(checkOrder(['他', '是', '我', '朋友'], order.answer as string[])).toBe(true)
    expect(checkOrder(['我', '是', '他', '朋友'], order.answer as string[])).toBe(false)
    expect(solvedSentence(fill)).toBe('她是中国人。')
    expect(pickExercise(point('p'), 0)).toBe(fill)
    expect(pickExercise(point('p'), 3)).toBe(order)
  })
})

describe('grammar in the daily queue', () => {
  const now = Date.UTC(2026, 11, 17, 3)
  it('mixes a grammar point in after a few new words, within its own limit', () => {
    const q = buildQueue({
      cards: [], unseenWordIds: ['a', 'b', 'c', 'd', 'e'], unseenGrammarIds: ['g1', 'g2', 'g3'],
      now, dayEnd: now + 3600_000, newLeft: 5, grammarNewLeft: 2, reviewsLeft: 100,
    })
    expect(q.items.map(itemKey)).toEqual(['word:a', 'word:b', 'word:c', 'word:d', 'grammar:g1', 'word:e', 'grammar:g2'])
    expect(q.fresh).toBe(7)
  })
  it('keeps the spacing when some new words were already done today', () => {
    const q = buildQueue({
      cards: [], unseenWordIds: ['e', 'f', 'g', 'h', 'i'], unseenGrammarIds: ['g1', 'g2'],
      now, dayEnd: now + 3600_000, newLeft: 5, grammarNewLeft: 2, reviewsLeft: 100, wordsDone: 4, grammarDone: 0,
    })
    expect(q.items.map(itemKey).slice(0, 2)).toEqual(['grammar:g1', 'word:e'])
    expect(q.items.map(itemKey)[5]).toBe('grammar:g2')
  })
  it('counts new grammar apart from new words', () => {
    const c = countDay([
      { id: '1', cardId: 'grammar:g', rating: 3, reviewedAt: 0, day: 'd', stateBefore: 0 },
      { id: '2', cardId: 'word:w', rating: 3, reviewedAt: 0, day: 'd', stateBefore: 0 },
      { id: '3', cardId: 'word:x', rating: 3, reviewedAt: 0, day: 'd', stateBefore: 2 },
    ])
    expect(c).toEqual({ newDone: 1, newGrammarDone: 1, reviewsDone: 1 })
  })
  it('loads grammar from the database, skips points with no exercises and respects the limit', async () => {
    await db.words.bulkAdd([word('w1')])
    await db.grammar.bulkAdd([point('g2', 1, 2), point('g1', 1, 1), point('empty', 1, 0, [])])
    await db.settings.put({ key: 'grammarNewPerDay', value: 1 })
    let q = await loadQueue()
    expect(q.items.map(itemKey)).toEqual(['word:w1', 'grammar:g1'])
    await answer(cardFor('grammar', 'g1'), 3)
    q = await loadQueue()
    expect(q.newGrammarDone).toBe(1)
    expect(q.items.map(itemKey)).not.toContain('grammar:g2')
  })
  it('lets a grammar point jump the queue', async () => {
    await db.grammar.bulkAdd([point('g1', 1, 1), point('g2', 2, 1)])
    await addToStudy('grammar', 'g2')
    const q = await loadQueue()
    expect(itemKey(q.items[0])).toBe('grammar:g2')
  })
})
