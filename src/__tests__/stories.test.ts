import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { finishLesson } from '../db/drills'
import { applySeed } from '../db/seed'
import { groupStories, storyLines, studyStoryWord } from '../db/stories'
import type { GrammarPoint, Story, Word } from '../db/types'
import { rowAt } from '../lib/storyAudio'
import { reloadUnfinished, saveStoryPlace, storyPlace } from '../lib/unfinished'

const read = <T,>(f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8')) as T
const stories = read<Story[]>('stories')
const words = read<Word[]>('hsk-words')
const grammar = read<GrammarPoint[]>('hsk-grammar')

const memory = new Map<string, string>()
globalThis.localStorage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) } as Storage

describe('stories', () => {
  it('are complete and tied to real grammar points and words', () => {
    const wordIds = new Set(words.map((w) => w.id)), points = new Set(grammar.map((g) => g.id))
    expect(new Set(stories.map((s) => s.id)).size).toBe(stories.length)
    for (const s of stories) {
      expect(s.hsk).toBeGreaterThan(0)
      const lines = storyLines(s)
      for (const x of [...lines, ...s.grammar.map((g) => g.example)]) {
        expect(x.zh && x.pinyin && x.vi, `${s.id} ${x.zh}`).toBeTruthy()
        expect(x.zh).not.toMatch(/[,?!"]/)
      }
      for (const g of s.grammar) expect(points.has(g.id), g.id).toBe(true)
      expect(new Set(s.words.map((w) => w.hanzi)).size).toBe(s.words.length)
      for (const w of s.words) {
        // 儿 joins the syllable before it.
        expect(w.pinyin.split(' ').length, w.hanzi).toBe(w.hanzi.replace(/(?<=[会馅])儿/, '').length)
        if (w.wordId) expect(wordIds.has(w.wordId)).toBe(true)
        if (w.line !== undefined) expect(lines[w.line].zh).toContain(w.hanzi)
      }
    }
  })
  it('keeps the parts of a story together, in order', () => {
    for (const g of groupStories(stories)) if (g.parts[0].part) expect(g.parts.map((p) => p.part)).toEqual(g.parts.map((_, i) => i + 1))
  })
})

describe('recorded audio', () => {
  const recorded = stories.filter((s) => s.audio)
  it('has a file and a time for every sentence, in both voices', () => {
    expect(recorded.length).toBeGreaterThan(0)
    for (const s of recorded) for (const v of [s.audio!.female, s.audio!.male]) {
      expect(existsSync(`public/${v.file.split('?')[0]}`), v.file).toBe(true)
      expect(Object.keys(v.times).map(Number)).toEqual(storyLines(s).map((x) => x.stt).sort((a, b) => a - b))
    }
  })
  it('finds the sentence by its number and the voice\'s own times', () => {
    for (const s of recorded) {
      const stt = storyLines(s).map((x) => x.stt)
      for (const { times } of [s.audio!.female, s.audio!.male]) stt.forEach((n, i) => {
        expect(rowAt(times, stt, times[n][0] - 0.02)).toBe(i)
        expect(rowAt(times, stt, times[n][1] + 0.3)).toBe(i)
      })
    }
  })
  it('does not depend on the order of the rows', () => {
    const times: Record<number, [number, number]> = { 7: [0, 2], 8: [2.6, 4], 9: [4.6, 6] }
    expect([1, 3, 5].map((t) => rowAt(times, [9, 7, 8], t))).toEqual([1, 2, 0])
  })
})

describe('saved progress', () => {
  beforeEach(async () => { memory.clear(); reloadUnfinished(); await Promise.all(db.tables.map((t) => t.clear())) })
  it('survives the update that brings the new grammar', async () => {
    const old = grammar.slice(0, 20).filter((g) => g.id !== 'hsk1-bu-tai')
    await applySeed(words.slice(0, 50), old)
    const card = { id: 'grammar:hsk1-shi', itemType: 'grammar' as const, itemId: 'hsk1-shi', due: 5, stability: 9, difficulty: 5, elapsed_days: 1, scheduled_days: 9, learning_steps: 0, reps: 4, lapses: 1, state: 2 }
    await db.cards.put(card)
    await db.grammar.update('hsk1-ma', { title: 'của tôi', edited: true })
    await applySeed(words.slice(0, 50), grammar)
    expect(await db.cards.toArray()).toEqual([card])
    expect((await db.grammar.get('hsk1-ma'))!.title).toBe('của tôi')
    expect(await db.grammar.get('hsk3-bijiao')).toBeTruthy()
  })
  it('keeps older unfinished lessons when story places are added', () => {
    memory.set('unfinishedLessons', JSON.stringify({ drills: {}, readings: { r: [1] } }))
    saveStoryPlace('s', 7)
    reloadUnfinished()
    expect(storyPlace('s', 20)).toBe(7)
    expect(storyPlace('s', 5)).toBe(0)
    expect(JSON.parse(memory.get('unfinishedLessons')!).readings).toEqual({ r: [1] })
  })
  it('counts a finished story once a day and adds key words once', async () => {
    const s = stories.find((x) => x.id === 'hoa-qua')!
    await finishLesson(s.id, 'story', 3, 3)
    await finishLesson(s.id, 'story', 3, 3)
    expect((await db.dailyStats.toArray())[0].drills).toBe(1)
    await applySeed(words, grammar)
    const own = s.words.find((w) => !w.wordId)!, builtIn = s.words.find((w) => w.wordId)!
    for (const w of [own, own, builtIn]) await studyStoryWord(s, w)
    expect(await db.cards.count()).toBe(2)
    expect(await db.words.where('source').equals('user').count()).toBe(1)
  })
})
