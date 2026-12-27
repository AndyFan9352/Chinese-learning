import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { finishDrill } from '../db/drills'
import { mergeTables } from '../db/merge'
import { answer, cardForWord, loadQueue } from '../db/review'
import { setSetting } from '../db/settings'
import { buildPayload } from '../db/sync'
import type { BackupTables, ClozeItem, Drill, ListenItem } from '../db/types'
import { diffChars, normalize, numberToChinese, sameWord } from '../lib/dictation'

const listening = JSON.parse(readFileSync('public/data/hsk-listening.json', 'utf8')) as Drill[]
const cloze = JSON.parse(readFileSync('public/data/hsk-cloze.json', 'utf8')) as Drill[]

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('built-in lessons', () => {
  it('has 25 listening and 15 fill-in lessons per level', () => {
    for (const hsk of [1, 2]) {
      expect(listening.filter((d) => d.hsk === hsk)).toHaveLength(25)
      expect(cloze.filter((d) => d.hsk === hsk)).toHaveLength(15)
      for (const d of cloze.filter((x) => x.hsk === hsk)) expect(d.items).toHaveLength(20)
    }
    for (const d of listening) {
      expect(d.items.length).toBeGreaterThanOrEqual(10)
      for (const it of d.items as ListenItem[]) {
        expect(it.pinyin).not.toMatch(/\d/)
        expect(it.vi).toBeTruthy()
        expect(normalize(it.zh)).not.toBe('')
      }
    }
    for (const d of cloze) for (const it of d.items as ClozeItem[]) {
      expect(it.answer).toMatch(/^[\u4e00-\u9fff]+$/)
      expect(it.answerPinyin).toBeTruthy()
    }
  })
})

describe('recorded lessons', () => {
  it('have a file and a time for every listening sentence', () => {
    for (const d of listening) {
      const { file, times } = d.audio!.female
      expect(existsSync(`public/${file.split('?')[0]}`), file).toBe(true)
      expect(Object.keys(times).map(Number)).toEqual(d.items.map((_, i) => i + 1))
    }
  })
})

describe('checking dictation', () => {
  it('ignores punctuation and spaces', () => {
    expect(diffChars('你好！我叫小明。', '你好 我叫小明').ok).toBe(true)
  })
  it('marks missing and wrong characters', () => {
    const d = diffChars('我喜欢喝茶。', '我喜换茶')
    expect(d.ok).toBe(false)
    expect(d.expected.map((m) => m.ok)).toEqual([true, true, false, false, true, true])
    expect(d.typed.map((m) => m.ok)).toEqual([true, true, false, true])
  })
  it('accepts Arabic numbers', () => {
    expect(numberToChinese(25)).toBe('二十五')
    expect(numberToChinese(10)).toBe('十')
    expect(numberToChinese(2500)).toBe('二千五百')
    expect(numberToChinese(105)).toBe('一百零五')
    expect(diffChars('一共两千五百块。', '一共2500块').ok).toBe(true)
    expect(diffChars('现在八点。', '现在8点').ok).toBe(true)
  })
  it('checks a filled blank', () => {
    expect(sameWord('喜欢', ' 喜欢 ')).toBe(true)
    expect(sameWord('喜欢', '喜')).toBe(false)
    expect(sameWord('喜欢', '')).toBe(false)
  })
})

describe('finishing a lesson', () => {
  it('counts 5 points once per lesson per day and keeps them through reviews', async () => {
    await setSetting('dailyGoal', 10)
    const d = listening[0]
    await finishDrill(d, 8)
    await finishDrill(d, 10)
    let stat = (await db.dailyStats.toArray())[0]
    expect(stat.drills).toBe(1)
    expect(await db.drillResults.count()).toBe(2)
    await finishDrill(cloze[0], 20)
    stat = (await db.dailyStats.toArray())[0]
    expect(stat.drills).toBe(2)
    expect(stat.goalMet).toBe(true)
    await db.words.add({ id: 'w', hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi', tags: [], examples: [], source: 'hsk', createdAt: 0, updatedAt: 0 })
    await answer(cardForWord('w'), 3)
    stat = (await db.dailyStats.toArray())[0]
    expect(stat.drills).toBe(2)
    expect((await loadQueue()).doneToday).toBe(11)
  })
  it('syncs and merges results', async () => {
    await finishDrill(cloze[1], 15)
    const t = { words: [], grammar: [], cards: [], reviewLogs: [], dailyStats: await db.dailyStats.toArray(), settings: [], readings: [], readingResults: [], drillResults: await db.drillResults.toArray() } as BackupTables
    expect(buildPayload(t, []).drillResults).toHaveLength(1)
    const empty = { ...t, dailyStats: [], drillResults: [] }
    const m = mergeTables(empty, t)
    expect(m.drillResults).toHaveLength(1)
    expect(m.dailyStats[0].drills).toBe(1)
  })
})
