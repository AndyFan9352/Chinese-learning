import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { inputMeanings, saveWord, validateWord } from '../db/edit'
import { posAbbrs, wordMeanings } from '../lib/pos'
import type { Word } from '../db/types'

beforeEach(async () => { await db.delete(); await db.open() })

describe('word types and meanings', () => {
  it('maps source codes to Vietnamese labels without duplicates', () => {
    expect(posAbbrs(['v', 'n', 'vn'])).toEqual(['đgt', 'dt'])
    expect(posAbbrs(['p', 'qv', 'g', 'Mg'])).toEqual(['gt', 'lgt'])
    expect(posAbbrs(['tt', 'dt'])).toEqual(['tt', 'dt'])
    expect(posAbbrs(undefined)).toEqual([])
  })
  it('falls back to splitting the summary for older words', () => {
    expect(wordMeanings({ meaningVi: 'học; học tập' })).toEqual(['học', 'học tập'])
    expect(wordMeanings({ meaningVi: 'x', meanings: [{ vi: 'a' }, { vi: ' ' }, { vi: 'b' }] })).toEqual(['a', 'b'])
  })
  it('saves several meanings, stars and word types; user meanings survive content updates', async () => {
    expect(inputMeanings({ meanings: [' a ', '', 'a', 'b'] })).toEqual(['a', 'b'])
    expect(validateWord({ hanzi: '猫', pinyin: 'mao1', meanings: ['', ' '], tags: [], examples: [] })).toHaveLength(1)
    const hsk: Word = { id: 'hsk-学习', hanzi: '学习', pinyin: 'xué xí', meaningVi: 'học', meanings: [{ vi: 'học' }], hsk: 1, freq: 5, pos: ['v'], tags: [], examples: [], source: 'hsk', createdAt: 0, updatedAt: 0 }
    await db.words.put(hsk)
    const w = await saveWord({ hanzi: '学习', pinyin: 'xué xí', meanings: ['học', 'học tập', 'noi theo'], freq: 3, pos: ['đgt', 'dt'], tags: ['bài 1'], examples: [] }, hsk)
    expect(w.meaningVi).toBe('học; học tập; noi theo')
    expect(w.meanings).toEqual([{ vi: 'học' }, { vi: 'học tập' }, { vi: 'noi theo' }])
    expect(w.freq).toBe(3)
    expect(posAbbrs(w.pos)).toEqual(['đgt', 'dt'])
    expect(w.edited).toBe(true)
    const { applySeed } = await import('../db/seed')
    await applySeed([{ ...hsk, meanings: [{ vi: 'mới' }] }] as never, [])
    expect(wordMeanings((await db.words.get(hsk.id))!)).toEqual(['học', 'học tập', 'noi theo'])
  })
})
