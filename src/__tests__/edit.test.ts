import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import { deleteWord, findDuplicateWord, orderExercise, saveGrammar, saveWord, setSuspended, splitTags, validateGrammar, validateWord } from '../db/edit'
import { answer, cardFor, loadQueue } from '../db/review'
import { applySeed } from '../db/seed'
import type { Word } from '../db/types'
import { itemKey } from '../lib/queue'

const hsk: Word = { id: 'hsk-学习', hanzi: '学习', pinyin: 'xué xí', meaningVi: 'học', hsk: 1, freq: 5, tags: [], examples: [], source: 'hsk', createdAt: 0, updatedAt: 0 }
const input = (over: Partial<Parameters<typeof saveWord>[0]> = {}) => ({ hanzi: '猫', pinyin: 'mao1', meaningVi: 'con mèo', tags: ['động vật'], examples: [], ...over })

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('words', () => {
  it('validates and normalises a new word', async () => {
    expect(validateWord(input({ hanzi: 'abc', meaningVi: '' }))).toHaveLength(2)
    const w = await saveWord(input({ examples: [{ zh: '我有一只猫。', pinyin: 'wo3 you3 yi4 zhi1 mao1' }, { zh: '  ' }] }))
    expect(w.source).toBe('user')
    expect(w.pinyin).toBe('māo')
    expect(w.examples).toHaveLength(1)
    expect(w.examples[0].pinyin).toBe('wǒ yǒu yì zhī māo')
    expect(await findDuplicateWord('猫', 'māo')).toBeTruthy()
    expect(await findDuplicateWord('猫', 'mao1', w.id)).toBeUndefined()
  })
  it('keeps review progress when a built-in word is edited, and content updates leave it alone', async () => {
    await db.words.add(hsk)
    await answer(cardFor('word', hsk.id), 3)
    const before = await db.cards.get('word:hsk-学习')
    await saveWord(input({ hanzi: '学习', pinyin: 'xué xí', meaningVi: 'học tập (sửa)' }), hsk)
    expect(await db.cards.get('word:hsk-学习')).toEqual(before)
    const saved = (await db.words.get(hsk.id))!
    expect(saved.edited).toBe(true)
    await applySeed([{ ...hsk, meaningVi: 'học (mới)' }] as never, [])
    expect((await db.words.get(hsk.id))!.meaningVi).toBe('học tập (sửa)')
  })
  it('deletes a word with its card and history', async () => {
    const w = await saveWord(input())
    await answer(cardFor('word', w.id), 3)
    await deleteWord(w.id)
    expect(await db.words.get(w.id)).toBeUndefined()
    expect(await db.cards.get(`word:${w.id}`)).toBeUndefined()
    expect(await db.reviewLogs.where('cardId').equals(`word:${w.id}`).count()).toBe(0)
  })
  it('takes suspended items out of reviews and puts them back', async () => {
    const w = await saveWord(input())
    await setSuspended('word', w.id, true)
    expect((await loadQueue()).items.map(itemKey)).not.toContain(`word:${w.id}`)
    await setSuspended('word', w.id, false)
    expect((await loadQueue()).items.map(itemKey)).toContain(`word:${w.id}`)
  })
  it('splits tags', () => {
    expect(splitTags('a, b; #c, a,,')).toEqual(['a', 'b', 'c'])
  })
})

describe('grammar', () => {
  it('builds reorder exercises from spaced text', () => {
    expect(orderExercise('我 是 学生 。', 'Tôi là học sinh', 'x')).toEqual({ id: 'x', type: 'order', prompt: '我是学生。', answer: ['我', '是', '学生'], vi: 'Tôi là học sinh' })
    expect(orderExercise('你 去 吗 ?', undefined, 'y').prompt).toBe('你去吗？')
  })
  it('checks exercises before saving', () => {
    const base = { title: 'X', pattern: '', explanation: '', examples: [], tags: [] }
    expect(validateGrammar({ ...base, exercises: [{ id: '1', type: 'fill', prompt: '我是学生', answer: '是' }] })[0]).toContain('chỗ trống')
    expect(validateGrammar({ ...base, exercises: [{ id: '1', type: 'fill', prompt: '我___学生', answer: '是', options: ['是'] }] })[0]).toContain('trùng')
    expect(validateGrammar({ ...base, exercises: [orderExercise('我是学生')] })[0]).toContain('2 phần')
    expect(validateGrammar({ ...base, title: ' ', exercises: [] })).toHaveLength(1)
  })
  it('saves user grammar that then enters the review queue', async () => {
    const g = await saveGrammar({
      title: 'Câu chữ 把', pattern: 'S + 把 + O + V', explanation: '', examples: [], tags: [],
      exercises: [{ id: 'f', type: 'fill', prompt: '我___书放在桌子上。', answer: '把', options: ['被', '给', '在'] }],
    })
    expect(g.source).toBe('user')
    const q = await loadQueue()
    expect(q.items.map(itemKey)).toContain(`grammar:${g.id}`)
  })
})
