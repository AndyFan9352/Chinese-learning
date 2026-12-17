import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { SrsCard, Word } from '../db/types'
import { memoryInfo } from '../lib/memory'
import { fold, searchWords } from '../lib/search'

const words: Word[] = JSON.parse(readFileSync('public/data/hsk-words.json', 'utf8')).map((w: Word) => ({ ...w, tags: w.tags ?? [], examples: w.examples ?? [] }))
const top = (q: string) => searchWords(words, q, 5).map((w) => w.hanzi)

describe('searchWords', () => {
  it('finds by hanzi', () => expect(top('学习')[0]).toBe('学习'))
  it('finds by pinyin with marks, without marks, numbered', () => {
    expect(top('xuéxí')[0]).toBe('学习')
    expect(top('xuexi')[0]).toBe('学习')
    expect(top('xue2 xi2')[0]).toBe('学习')
  })
  it('finds by Vietnamese with and without diacritics', () => {
    expect(top('cảm ơn')).toContain('谢谢')
    expect(top('cam on')).toContain('谢谢')
  })
  it('finds by English', () => expect(top('thank')).toContain('谢谢'))
  it('folds Vietnamese', () => expect(fold('Đường')).toBe('duong'))
})

describe('memoryInfo', () => {
  const base: SrsCard = {
    id: 'word:x', itemType: 'word', itemId: 'x', due: 0, stability: 30, difficulty: 5, elapsed_days: 0,
    scheduled_days: 30, learning_steps: 0, reps: 5, lapses: 0, state: 2, last_review: Date.now(),
  }
  it('is "Chưa học" without a card', () => expect(memoryInfo(undefined).label).toBe('Chưa học'))
  it('maps stability to a stage and recall to %', () => {
    const m = memoryInfo(base)
    expect(m.label).toBe('Nhớ tốt')
    expect(m.percent).toBe(100)
    const later = memoryInfo(base, Date.now() + 30 * 86_400_000)
    expect(later.percent).toBeGreaterThan(85)
    expect(later.percent).toBeLessThan(95)
  })
})

describe('folded Vietnamese ranking', () => {
  it('puts a whole-meaning match before words that only contain it', async () => {
    const { searchWords } = await import('../lib/search')
    const mk = (id: string, meaningVi: string, freq: number) => ({ id, hanzi: id, pinyin: 'x', meaningVi, freq, tags: [], examples: [], source: 'hsk' as const, createdAt: 0, updatedAt: 0 })
    const r = searchWords([mk('别', 'rời khỏi; (văn học) phân biệt', 5), mk('学习', 'học; tìm hiểu', 4), mk('学生', 'học sinh', 4)], 'hoc')
    expect(r.map((w) => w.id)).toEqual(['学习', '学生', '别'])
  })
})
