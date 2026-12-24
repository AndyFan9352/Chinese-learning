import { newId } from '../lib/id'
import { newCard } from '../lib/srs'
import { numberedToMarked, pinyinKey } from '../lib/pinyin'
import { setBookmark } from './bookmarks'
import { db } from './db'
import { recordDeletion, requestSync } from './sync'
import type { Example, Exercise, GrammarPoint, ItemType, Word } from './types'

/** "a, b; c" → ["a", "b", "c"] without duplicates or empty parts. */
export function splitTags(text: string): string[] {
  return [...new Set(text.split(/[,;|]/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean))]
}

function cleanExamples(list: Example[]): Example[] {
  return list
    .map((e) => ({
      zh: e.zh.trim(),
      pinyin: e.pinyin?.trim() ? numberedToMarked(e.pinyin) : undefined,
      vi: e.vi?.trim() || undefined,
      en: e.en?.trim() || undefined,
      source: e.source ?? 'user',
    }))
    .filter((e) => e.zh)
}

export interface WordInput {
  hanzi: string
  pinyin: string
  /** Separate meanings; when given, meaningVi is built from them. */
  meanings?: string[]
  meaningVi?: string
  meaningEn?: string
  hsk?: number
  /** Popularity 1–5 stars. */
  freq?: number
  /** Word-type codes or abbreviations. */
  pos?: string[]
  tags: string[]
  examples: Example[]
  notes?: string
  classifiers?: string[]
}

/** Meanings from the input, trimmed and deduplicated. */
export function inputMeanings(w: Pick<WordInput, 'meanings' | 'meaningVi'>): string[] {
  const list = w.meanings ?? (w.meaningVi ?? '').split(';')
  return [...new Set(list.map((m) => m.trim()).filter(Boolean))]
}

/** Problems that block saving, in Vietnamese. */
export function validateWord(w: WordInput): string[] {
  const errors: string[] = []
  if (!w.hanzi.trim()) errors.push('Cần nhập chữ Hán.')
  else if (!/\p{Script=Han}/u.test(w.hanzi)) errors.push('Chữ Hán phải có ít nhất một chữ Hán.')
  if (!w.pinyin.trim()) errors.push('Cần nhập pinyin.')
  if (!inputMeanings(w).length) errors.push('Cần nhập ít nhất một nghĩa tiếng Việt.')
  return errors
}

/** Another word with the same characters and reading, if any. */
export async function findDuplicateWord(hanzi: string, pinyin: string, exceptId?: string): Promise<Word | undefined> {
  const key = pinyinKey(pinyin)
  const same = await db.words.where('hanzi').equals(hanzi.trim()).toArray()
  return same.find((w) => w.id !== exceptId && pinyinKey(w.pinyin) === key)
}

/**
 * Create or update a word. Editing keeps the id, so the review card and its
 * progress stay attached. Editing a built-in word marks it as edited so content
 * updates no longer overwrite it.
 */
export async function saveWord(input: WordInput, existing?: Word, now = Date.now()): Promise<Word> {
  const meanings = inputMeanings(input)
  const fields = {
    hanzi: input.hanzi.trim(),
    pinyin: numberedToMarked(input.pinyin),
    meaningVi: meanings.join('; '),
    meanings: meanings.map((vi) => ({ vi })),
    meaningEn: input.meaningEn?.trim() || undefined,
    hsk: input.hsk && input.hsk >= 1 && input.hsk <= 9 ? input.hsk : undefined,
    freq: input.freq && input.freq >= 1 && input.freq <= 5 ? Math.round(input.freq) : undefined,
    pos: input.pos?.length ? input.pos : undefined,
    tags: input.tags,
    examples: cleanExamples(input.examples),
    notes: input.notes?.trim() || undefined,
    classifiers: input.classifiers?.length ? input.classifiers : undefined,
  }
  const word: Word = existing
    ? { ...existing, ...fields, edited: existing.source === 'hsk' ? true : existing.edited, updatedAt: now }
    : { id: `user-${newId()}`, ...fields, source: 'user', createdAt: now, updatedAt: now }
  await db.words.put(word)
  requestSync()
  return word
}

/** Remove an item with its review card and review history. Daily totals stay. */
async function removeItem(itemType: ItemType, itemId: string) {
  const cardId = `${itemType}:${itemId}`
  await db.transaction('rw', db.words, db.grammar, db.cards, db.reviewLogs, async () => {
    if (itemType === 'word') await db.words.delete(itemId)
    else await db.grammar.delete(itemId)
    await db.cards.delete(cardId)
    await db.reviewLogs.where('cardId').equals(cardId).delete()
  })
  await setBookmark(itemType, itemId, false)
  recordDeletion(itemType, itemId)
  requestSync()
}

export function deleteWord(id: string) {
  return removeItem('word', id)
}

export function deleteGrammar(id: string) {
  return removeItem('grammar', id)
}

/** Take an item out of reviews (or put it back) without losing its progress. */
export async function setSuspended(itemType: ItemType, itemId: string, suspended: boolean) {
  const id = `${itemType}:${itemId}`
  const card = (await db.cards.get(id)) ?? newCard(itemType, itemId)
  await db.cards.put({ ...card, suspended: suspended || undefined })
  requestSync()
}

export interface GrammarInput {
  title: string
  hsk?: number
  pattern: string
  explanation: string
  examples: Example[]
  exercises: Exercise[]
  tags: string[]
}

/** Exercise problems in Vietnamese, one per broken exercise. */
export function validateGrammar(g: GrammarInput): string[] {
  const errors: string[] = []
  if (!g.title.trim()) errors.push('Cần nhập tên điểm ngữ pháp.')
  g.exercises.forEach((e, i) => {
    const n = `Bài tập ${i + 1}`
    if (e.type === 'fill') {
      if ((e.prompt.match(/___/g) ?? []).length !== 1) errors.push(`${n}: câu phải có đúng một chỗ trống "___".`)
      if (!String(e.answer).trim()) errors.push(`${n}: cần nhập đáp án.`)
      if ((e.options ?? []).includes(String(e.answer).trim())) errors.push(`${n}: lựa chọn sai không được trùng đáp án.`)
    } else if ((e.answer as string[]).length < 2) {
      errors.push(`${n}: cần ít nhất 2 phần để sắp xếp (cách nhau bằng dấu cách).`)
    }
  })
  return errors
}

/** Order exercise from "我 是 学生 。": tokens split by spaces, end punctuation kept in the prompt. */
export function orderExercise(text: string, vi?: string, id = newId()): Exercise {
  const raw = text.trim()
  const end = raw.match(/[。？！.?!]$/)?.[0] ?? ''
  const body = end ? raw.slice(0, -1) : raw
  const tokens = body.split(/[\s|]+/).filter(Boolean)
  const endZh = end === '?' ? '？' : end === '!' ? '！' : end ? (end === '.' ? '。' : end) : '。'
  return { id, type: 'order', prompt: tokens.join('') + endZh, answer: tokens, vi: vi?.trim() || undefined }
}

export async function saveGrammar(input: GrammarInput, existing?: GrammarPoint, now = Date.now()): Promise<GrammarPoint> {
  const fields = {
    title: input.title.trim(),
    hsk: input.hsk && input.hsk >= 1 && input.hsk <= 9 ? input.hsk : undefined,
    pattern: input.pattern.trim(),
    explanation: input.explanation.trim(),
    examples: cleanExamples(input.examples),
    exercises: input.exercises.map((e) =>
      e.type === 'fill'
        ? {
            ...e,
            prompt: e.prompt.trim(),
            answer: String(e.answer).trim(),
            options: (e.options ?? []).map((o) => o.trim()).filter(Boolean),
            vi: e.vi?.trim() || undefined,
          }
        : { ...e, vi: e.vi?.trim() || undefined },
    ),
    tags: input.tags,
  }
  const point: GrammarPoint = existing
    ? { ...existing, ...fields, edited: existing.source === 'builtin' ? true : existing.edited, updatedAt: now }
    : { id: `user-${newId()}`, ...fields, source: 'user', createdAt: now, updatedAt: now }
  await db.grammar.put(point)
  requestSync()
  return point
}

/** Put a built-in item back to the shipped content (keeps tags, notes and review progress). */
export async function resetToBuiltin(itemType: ItemType, itemId: string) {
  const base = import.meta.env.BASE_URL
  if (itemType === 'word') {
    const all: Word[] = await (await fetch(`${base}data/hsk-words.json`)).json()
    const orig = all.find((w) => w.id === itemId)
    const cur = await db.words.get(itemId)
    if (!orig || !cur) return false
    await db.words.put({ ...orig, examples: orig.examples ?? [], tags: cur.tags, notes: cur.notes, source: 'hsk', edited: undefined, createdAt: cur.createdAt, updatedAt: Date.now() })
  } else {
    const all: GrammarPoint[] = await (await fetch(`${base}data/hsk-grammar.json`)).json()
    const orig = all.find((g) => g.id === itemId)
    const cur = await db.grammar.get(itemId)
    if (!orig || !cur) return false
    await db.grammar.put({ ...orig, tags: cur.tags, source: 'builtin', edited: undefined, createdAt: cur.createdAt, updatedAt: Date.now() })
  }
  requestSync()
  return true
}

/**
 * All tags used in a table, sorted. Reads the rows instead of the multi-entry
 * index's unique keys, which Safari on iPhone can fail on.
 */
export async function allTags(table: 'words' | 'grammar'): Promise<string[]> {
  const set = new Set<string>()
  await db[table].each((row) => { for (const t of row.tags ?? []) set.add(t) })
  return [...set].sort((a, b) => a.localeCompare(b, 'vi'))
}
