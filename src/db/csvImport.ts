import { parseCsv } from '../lib/csv'
import { newId } from '../lib/id'
import { numberedToMarked, pinyinKey } from '../lib/pinyin'
import { db } from './db'
import type { Word } from './types'

export const CSV_TEMPLATE =
  'hanzi,pinyin,meaning_vi,meaning_en,hsk,tags,example,example_vi\n' +
  '你好,ni3 hao3,xin chào,hello,1,chào hỏi;bài 1,你好！,Xin chào!\n' +
  '谢谢,xiè xie,cảm ơn,thank you,1,bài 1,,\n'

const ALIASES: Record<string, string> = {
  hanzi: 'hanzi', 'chữ hán': 'hanzi', chu_han: 'hanzi', word: 'hanzi',
  pinyin: 'pinyin',
  meaning_vi: 'meaning_vi', 'nghĩa': 'meaning_vi', nghia: 'meaning_vi', vi: 'meaning_vi',
  meaning_en: 'meaning_en', en: 'meaning_en', english: 'meaning_en',
  hsk: 'hsk', tags: 'tags', tag: 'tags',
  example: 'example', 'ví dụ': 'example', vi_du: 'example',
  example_vi: 'example_vi',
}

export interface CsvPreview {
  words: Word[]
  duplicates: string[]
  errors: string[]
}

/** Parse a CSV of words. Rows already in the database (same hanzi + pinyin) are skipped. */
export async function previewCsv(text: string): Promise<CsvPreview> {
  const rows = parseCsv(text)
  const errors: string[] = []
  if (rows.length < 2) return { words: [], duplicates: [], errors: ['Tệp CSV trống hoặc thiếu dòng tiêu đề.'] }
  const header = rows[0].map((h) => ALIASES[h.trim().toLowerCase()] ?? '')
  const col = (name: string) => header.indexOf(name)
  if (col('hanzi') < 0 || col('pinyin') < 0 || col('meaning_vi') < 0) {
    return { words: [], duplicates: [], errors: ['Cần có các cột: hanzi, pinyin, meaning_vi.'] }
  }
  const existing = new Set((await db.words.toArray()).map((w) => w.hanzi + '|' + pinyinKey(w.pinyin)))
  const words: Word[] = []
  const duplicates: string[] = []
  const now = Date.now()
  rows.slice(1).forEach((r, i) => {
    const get = (name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '')
    const hanzi = get('hanzi')
    const pinyin = numberedToMarked(get('pinyin'))
    const meaningVi = get('meaning_vi')
    if (!hanzi || !pinyin || !meaningVi) {
      errors.push(`Dòng ${i + 2}: thiếu chữ Hán, pinyin hoặc nghĩa.`)
      return
    }
    const key = hanzi + '|' + pinyinKey(pinyin)
    if (existing.has(key)) { duplicates.push(hanzi); return }
    existing.add(key)
    const hskNum = Number(get('hsk'))
    const example = get('example')
    words.push({
      id: newId(),
      hanzi,
      pinyin,
      meaningVi,
      meaningEn: get('meaning_en') || undefined,
      hsk: hskNum >= 1 && hskNum <= 9 ? hskNum : undefined,
      tags: get('tags').split(/[;|]/).map((t) => t.trim()).filter(Boolean),
      examples: example ? [{ zh: example, vi: get('example_vi') || undefined, source: 'user' }] : [],
      source: 'user',
      createdAt: now,
      updatedAt: now,
    })
  })
  return { words, duplicates, errors }
}

export async function commitCsv(words: Word[]) {
  await db.words.bulkAdd(words)
}
