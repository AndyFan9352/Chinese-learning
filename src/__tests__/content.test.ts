import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { applySeed } from '../db/seed'
import type { GrammarPoint, Word } from '../db/types'

const words: Word[] = JSON.parse(readFileSync('public/data/hsk-words.json', 'utf8'))
const grammar: GrammarPoint[] = JSON.parse(readFileSync('public/data/hsk-grammar.json', 'utf8'))

describe('built-in content', () => {
  it('has HSK 1 and 2 words with meanings', () => {
    expect(words.filter((w) => w.hsk === 1).length).toBeGreaterThan(450)
    expect(words.filter((w) => w.hsk === 2).length).toBeGreaterThan(700)
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length)
    for (const w of words) {
      expect(w.meaningVi, w.hanzi).toBeTruthy()
      expect(w.pinyin, w.hanzi).not.toMatch(/\d/)
      expect(w.freq).toBeGreaterThanOrEqual(1)
      expect(w.freq).toBeLessThanOrEqual(5)
    }
  })
  it('has one pinyin syllable per character (erhua aside)', () => {
    const bad = words.filter((w) => !w.hanzi.includes('儿') && w.pinyin.split(' ').length !== [...w.hanzi].length)
    expect(bad.map((w) => `${w.hanzi} ${w.pinyin}`)).toEqual([])
  })
  it('grammar exercises are well-formed', () => {
    expect(grammar.length).toBeGreaterThanOrEqual(50)
    for (const g of grammar) {
      expect(g.examples.length, g.id).toBeGreaterThanOrEqual(3)
      for (const e of g.exercises) {
        if (e.type === 'fill') {
          expect(e.prompt, e.id).toContain('___')
          expect(e.answer, e.id).toBeTruthy()
          expect(new Set(e.options).size, e.id).toBe(3)
          expect(e.options, e.id).not.toContain(e.answer)
        } else {
          expect((e.answer as string[]).join('') + '。', e.id).toBe(e.prompt)
        }
      }
    }
  })
})

describe('applySeed', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
  })
  it('loads everything, then keeps user edits and tags on reload', async () => {
    await applySeed(words, grammar)
    expect(await db.words.count()).toBe(words.length)
    expect(await db.grammar.count()).toBe(grammar.length)
    const id = words[0].id
    await db.words.update(id, { meaningVi: 'nghĩa của tôi', edited: true })
    await db.words.update(words[1].id, { tags: ['bài 1'] })
    await applySeed(words, grammar)
    expect((await db.words.get(id))!.meaningVi).toBe('nghĩa của tôi')
    expect((await db.words.get(words[1].id))!.tags).toEqual(['bài 1'])
  })
})
