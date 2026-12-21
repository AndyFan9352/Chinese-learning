import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { deleteReading, finishReading, parseLines, saveReading, suggestedReading } from '../db/readings'
import { applySeed, type SeedReading } from '../db/seed'
import { buildPayload, mergeRemote } from '../db/sync'
import type { BackupTables, Reading } from '../db/types'

const data: SeedReading[] = JSON.parse(readFileSync(new URL('../../public/data/hsk-readings.json', import.meta.url), 'utf8'))
const grammarIds = new Set((JSON.parse(readFileSync(new URL('../../public/data/hsk-grammar.json', import.meta.url), 'utf8')) as { id: string }[]).map((g) => g.id))

const reading = (id: string, over: Partial<Reading> = {}): Reading => ({
  id, title: id, topic: id, lines: [{ zh: '你好。' }], keyWords: [], grammar: [], tags: [], source: 'builtin', createdAt: 0, updatedAt: 0,
  questions: [{ type: 'tf', zh: '对吗？', answer: true }, { type: 'mc', zh: '哪个？', options: ['a', 'b'], answer: 1 }], ...over,
})

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('built-in readings', () => {
  it('cover 71 HSK 1 and 58 HSK 2 topics, each with questions and pinyin', () => {
    expect(data.filter((r) => r.hsk === 1)).toHaveLength(71)
    expect(data.filter((r) => r.hsk === 2)).toHaveLength(58)
    for (const r of data) {
      expect(r.questions.length).toBeGreaterThanOrEqual(3)
      for (const l of r.lines) {
        expect(l.pinyin, l.zh).toBeTruthy()
        expect(l.vi, l.zh).toBeTruthy()
        expect(l.pinyin).not.toMatch(/\d/)
      }
      for (const q of r.questions) {
        if (q.type === 'mc') expect(q.options![q.answer as number]).toBeTruthy()
        else expect(typeof q.answer).toBe('boolean')
      }
      for (const g of r.grammar) expect(grammarIds.has(g), g).toBe(true)
    }
  })
})

describe('reading progress', () => {
  it('counts a reading once a day toward the goal and keeps every attempt', async () => {
    await db.settings.bulkPut([{ key: 'dailyGoal', value: 5 }, { key: 'dayStartHour', value: 0 }])
    const r = reading('r1')
    const now = Date.UTC(2026, 11, 21, 12)
    const first = await finishReading(r, [true, 0], now)
    expect(first).toMatchObject({ correct: 1, total: 2 })
    await finishReading(r, [true, 1], now + 1000)
    const day = first.day
    const stat = await db.dailyStats.get(day)
    expect(stat).toMatchObject({ readings: 1, reviews: 0, goalMet: true })
    expect(await db.readingResults.count()).toBe(2)
  })
  it('suggests the first unfinished built-in reading', async () => {
    await applySeed([], [], 0, data.slice(0, 3))
    expect((await suggestedReading())?.reading.id).toBe('hsk1-01')
    await finishReading((await db.readings.get('hsk1-01'))!, [], Date.UTC(2020, 0, 1))
    expect((await suggestedReading())?.reading.id).toBe('hsk1-02')
  })
  it('seeding keeps a reading the user edited', async () => {
    await applySeed([], [], 0, data.slice(0, 1))
    const r = (await db.readings.get('hsk1-01'))!
    await saveReading({ title: 'Mine', topic: '', lines: r.lines, questions: [], tags: [] }, r)
    await applySeed([], [], 1, data.slice(0, 1))
    expect((await db.readings.get('hsk1-01'))!.title).toBe('Mine')
  })
  it('deleting a user reading removes its results', async () => {
    const r = await saveReading({ title: 'T', topic: '', lines: [{ zh: '你好' }], questions: [], tags: [] })
    await finishReading(r, [])
    await deleteReading(r.id)
    expect(await db.readings.count()).toBe(0)
    expect(await db.readingResults.count()).toBe(0)
  })
})

describe('pasted readings', () => {
  it('splits lines, finds speakers and pairs Vietnamese', () => {
    const lines = parseLines('A：你好！\n\n我叫李明。', 'A: Xin chào!\nTôi tên là Lý Minh.')
    expect(lines).toEqual([{ speaker: 'A', zh: '你好！', vi: 'Xin chào!' }, { zh: '我叫李明。', vi: 'Tôi tên là Lý Minh.' }])
  })
})

describe('reading sync', () => {
  const tables = (p: Partial<BackupTables> = {}): BackupTables => ({ words: [], grammar: [], cards: [], reviewLogs: [], dailyStats: [], settings: [], readings: [], readingResults: [], ...p })
  it('sends only the user\'s readings plus all results, and applies deletions', () => {
    const mine = reading('u1', { source: 'user' })
    const p = buildPayload(tables({ readings: [reading('b1'), mine], readingResults: [{ id: 'x', readingId: 'u1', day: 'd', doneAt: 1, correct: 1, total: 1 }] }), [])
    expect(p.readings.map((r) => r.id)).toEqual(['u1'])
    expect(p.readingResults).toHaveLength(1)
    const local = tables({ readings: [mine], readingResults: p.readingResults })
    const r = mergeRemote(local, { ...p, readings: [], readingResults: [], deleted: [{ type: 'reading', id: 'u1', at: 5 }] }, [])
    expect(r.remove.readings).toEqual(['u1'])
    expect(r.remove.readingResults).toEqual(['x'])
  })
})

describe('auto pinyin', () => {
  it('formats pinyin-pro output for a pasted line', async () => {
    const { autoPinyin } = await import('../lib/autoPinyin')
    const [a, b] = await autoPinyin(['我有一点儿累。你呢？', '他说："好！"'])
    expect(a).toBe('Wǒ yǒu yì diǎnr lèi. Nǐ ne?')
    expect(b).toMatch(/^Tā shuō: "hǎo!"$/)
  })
})
