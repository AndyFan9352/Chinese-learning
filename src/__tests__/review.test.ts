import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { addWordToStudy, answer, cardForWord, learnNow, loadQueue, undoAnswer } from '../db/review'
import { setSetting } from '../db/settings'
import type { SrsCard, Word } from '../db/types'
import { checkMeaning } from '../lib/answerCheck'
import { buildQueue } from '../lib/queue'
import { formatInterval, newCard, schedule } from '../lib/srs'

const word = (id: string, hsk = 1, freq = 3, source: Word['source'] = 'hsk'): Word => ({
  id, hanzi: id, pinyin: 'a', meaningVi: 'x', hsk, freq, tags: [], examples: [], source, createdAt: 0, updatedAt: 0,
})

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('buildQueue', () => {
  const now = Date.UTC(2026, 11, 17, 3)
  const dayEnd = now + 10 * 3600_000
  const review = (id: string, due: number): SrsCard => ({ ...newCard('word', id, now), state: 2, due, last_review: now - 86400_000 })
  it('respects new and review limits and mixes new cards in', () => {
    const cards = Array.from({ length: 8 }, (_, i) => review(`r${i}`, now - 1000))
    const q = buildQueue({ cards, unseenWordIds: ['n1', 'n2', 'n3'], now, dayEnd, newLeft: 2, reviewsLeft: 6 })
    expect(q.review).toBe(6)
    expect(q.fresh).toBe(2)
    expect(q.items).toHaveLength(8)
    expect(q.items.findIndex((i) => i.kind === 'new')).toBeGreaterThan(0)
  })
  it('includes reviews due later today but not tomorrow', () => {
    const q = buildQueue({ cards: [review('a', now + 3600_000), review('b', dayEnd + 1)], unseenWordIds: [], now, dayEnd, newLeft: 0, reviewsLeft: 100 })
    expect(q.review).toBe(1)
  })
  it('puts a just-failed learning card at the end', () => {
    const failed = { ...newCard('word', 'f', now), state: 1, due: now + 60_000 }
    const q = buildQueue({ cards: [failed, review('a', now - 1)], unseenWordIds: [], now, dayEnd, newLeft: 0, reviewsLeft: 100 })
    expect(q.items.map((i) => (i.kind === 'card' ? i.card.itemId : i.itemId))).toEqual(['a', 'f'])
  })
})

describe('review flow', () => {
  it('introduces new words in order, records answers, limits new cards, undoes', async () => {
    await db.words.bulkAdd([word('h2', 2, 5), word('h1a', 1, 2), word('h1b', 1, 5), word('mine', undefined, 1, 'user')])
    await db.settings.put({ key: 'newPerDay', value: 2 })
    let q = await loadQueue()
    expect(q.items.map((i) => (i.kind === 'new' ? i.itemId : i.card.itemId))).toEqual(['mine', 'h1b'])
    const u = await answer(cardForWord('mine'), 3)
    q = await loadQueue()
    expect(q.newDone).toBe(1)
    expect(q.doneToday).toBe(1)
    expect((await db.cards.get('word:mine'))!.state).toBeGreaterThan(0)
    await undoAnswer(u, 'word:mine')
    expect(await db.cards.get('word:mine')).toBeUndefined()
    expect((await loadQueue()).doneToday).toBe(0)
  })
  it('lets a word jump the new queue', async () => {
    await db.words.bulkAdd([word('a', 1, 5), word('b', 2, 1)])
    await addWordToStudy('b')
    const q = await loadQueue()
    expect(q.items[0].kind === 'card' && q.items[0].card.itemId).toBe('b')
  })
  it('"Học ngay" queues the chosen words first, beyond the daily limit', async () => {
    const store = new Map<string, string>()
    globalThis.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } as Storage
    await setSetting('newPerDay', 2)
    await db.words.bulkAdd(['a', 'b', 'c', 'd', 'e'].map((id) => word(id, 1, 5)))
    await learnNow(['e', 'd', 'c'])
    const q = await loadQueue()
    expect(q.fresh).toBe(5)
    expect(q.items.slice(0, 3).map((i) => (i.kind === 'card' ? i.card.itemId : i.itemId))).toEqual(['e', 'd', 'c'])
  })
})

describe('srs helpers', () => {
  it('Good on a new card schedules minutes, then days', () => {
    const now = Date.now()
    const c1 = schedule(newCard('word', 'x', now), 3, now)
    expect(c1.state).toBe(1)
    const c2 = schedule(c1, 3, c1.due)
    expect(c2.due - c1.due).toBeGreaterThan(12 * 3600_000)
  })
  it('formats intervals', () => {
    expect(formatInterval(60_000)).toBe('1 phút')
    expect(formatInterval(3 * 86400_000)).toBe('3 ngày')
    expect(formatInterval(400 * 86400_000)).toBe('1,1 năm')
  })
  it('checks typed meanings loosely', () => {
    expect(checkMeaning('hoc', 'học; tìm hiểu')).toBe(true)
    expect(checkMeaning('tìm hiểu', 'học; tìm hiểu')).toBe(true)
    expect(checkMeaning('ăn', 'học; tìm hiểu')).toBe(false)
  })
})
