import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Drill, GrammarPoint, SrsCard, Word, WordPattern } from '../db/types'
import { grammarStatus, lessonGrammar } from '../lib/grammarStatus'
import { grammarIn } from '../lib/sentenceGrammar'
import { relatedGrammar } from '../lib/wordGrammar'

const read = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))
const words: Word[] = read('hsk-words')
const ids = new Set((read('hsk-grammar') as GrammarPoint[]).map((g) => g.id))
const patterns: Record<string, WordPattern[]> = read('word-patterns')
const drills: Drill[] = [...read('hsk-listening'), ...read('hsk-cloze')]

describe('grammar of a word', () => {
  it('only links to existing points, for nearly every word', () => {
    let none = 0
    for (const w of words) {
      const links = relatedGrammar(w)
      if (!links.length && !Object.hasOwn(patterns, w.hanzi)) none++
      for (const l of links) expect(ids.has(l.id), `${w.hanzi} ${l.id}`).toBe(true)
    }
    expect(none / words.length).toBeLessThan(0.03)
  })
  it('has patterns only for words in the list, each with an example using the word', () => {
    const known = new Set(words.map((w) => w.hanzi))
    for (const [hanzi, list] of Object.entries(patterns)) {
      expect(known.has(hanzi), hanzi).toBe(true)
      for (const p of list) expect(p.note && p.example.zh && p.example.pinyin && p.example.vi, hanzi).toBeTruthy()
    }
  })
})

describe('grammar of a lesson', () => {
  it('finds the structures of a sentence, most telling first', () => {
    expect(grammarIn('虽然很累，但是我很高兴。')[0]).toBe('hsk2-suiran')
    expect(grammarIn('他比我高。')).toContain('hsk2-bi')
    expect(grammarIn('要不要带一些水果？')).not.toContain('hsk2-bie')
    expect(grammarIn('我买一点儿水。')).not.toContain('hsk1-date-time')
    expect(grammarIn('它跑得比我快多了。')).not.toContain('hsk2-yao-le')
    expect(grammarIn('我们学校有很多学生。')).toEqual(['hsk1-you'])
    expect(grammarIn('再见！')).toEqual([])
  })
  it('notes several existing points in every lesson', () => {
    for (const d of drills) {
      const found = [...lessonGrammar(d).keys()]
      expect(found.length, d.id).toBeGreaterThanOrEqual(3)
      for (const id of found) expect(ids.has(id), id).toBe(true)
    }
  })
  it('groups points by how well they are remembered', () => {
    const card = (state: number, stability: number) => ({ state, stability, last_review: 1, due: 2, difficulty: 5, elapsed_days: 0, scheduled_days: 1, reps: 1, lapses: 0, learning_steps: 0 }) as unknown as SrsCard
    expect(grammarStatus(undefined)).toBe('new')
    expect(grammarStatus(card(0, 0))).toBe('new')
    expect(grammarStatus(card(2, 10))).toBe('learning')
    expect(grammarStatus(card(3, 40))).toBe('learning')
    expect(grammarStatus(card(2, 40))).toBe('known')
  })
})
