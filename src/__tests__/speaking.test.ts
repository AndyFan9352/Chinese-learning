import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { SpeakLesson, SpeakLine, Word } from '../db/types'

const lessons = JSON.parse(readFileSync('public/data/speaking.json', 'utf8')) as SpeakLesson[]
const wordIds = new Set((JSON.parse(readFileSync('public/data/hsk-words.json', 'utf8')) as Word[]).map((w) => w.id))
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length

describe('speaking lessons', () => {
  it('has every part filled in for each topic', () => {
    expect(lessons).toHaveLength(22)
    expect(new Set(lessons.map((l) => l.id)).size).toBe(22)
    for (const l of lessons) {
      expect(l.conversations.length).toBeGreaterThanOrEqual(3)
      for (const c of l.conversations) {
        expect(c.lines.length).toBeGreaterThanOrEqual(6)
        expect(new Set(c.lines.map((x) => x.role)).size).toBe(c.roles.length)
      }
      expect(l.words.length).toBeGreaterThanOrEqual(10)
      expect(new Set(l.words.map((w) => w.hanzi)).size).toBe(l.words.length)
      for (const w of l.words) if (w.wordId) expect(wordIds.has(w.wordId)).toBe(true)
      for (const g of l.grammar) expect(g.examples.length).toBeGreaterThan(0)
    }
  })
  it('has one pinyin syllable per character, with 儿 joined to the one before', () => {
    const lines: SpeakLine[] = lessons.flatMap((l) => [...l.conversations.flatMap((c) => c.lines), ...l.words.map((w) => w.example), ...l.grammar.flatMap((g) => g.examples)])
    for (const x of lines) {
      expect(x.vi).toBeTruthy()
      const joined = count(x.zh, /儿/g) - count(x.zh, /女儿/g)
      expect([x.zh, count(x.pinyin, /\p{L}+/gu)]).toEqual([x.zh, count(x.zh, /\p{Script=Han}/gu) - joined])
    }
  })
})
