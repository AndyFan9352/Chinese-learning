import { wordMeanings } from './pos'
import type { Word } from '../db/types'
import { pinyinKey } from './pinyin'

/** Lowercase and strip diacritics (Vietnamese đ → d) for loose matching. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase()
}

const HAN = /\p{Script=Han}/u

/**
 * Rank words for a query typed as hanzi, pinyin (with or without tones/numbers)
 * or a Vietnamese/English meaning. Exact matches first, then prefixes, then contains.
 */
export function searchWords(words: Word[], query: string, limit = 100): Word[] {
  const q = query.trim()
  if (!q) return []
  const scored: [number, Word][] = []
  if (HAN.test(q)) {
    for (const w of words) {
      if (w.hanzi === q) scored.push([0, w])
      else if (w.hanzi.startsWith(q)) scored.push([1, w])
      else if (w.hanzi.includes(q)) scored.push([2, w])
      else if (w.examples.some((e) => e.zh.includes(q))) scored.push([5, w])
    }
  } else {
    const py = pinyinKey(q)
    const f = fold(q)
    const hasMarks = q !== fold(q) && /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(q)
    for (const w of words) {
      const wp = pinyinKey(w.pinyin)
      const allVi = wordMeanings(w).join('; ')
      const vi = allVi.toLowerCase()
      const viF = fold(allVi)
      const viParts = vi.split(/[;,]\s*/)
      const viFParts = viF.split(/[;,]\s*/).map((x) => x.replace(/\([^)]*\)/g, '').trim())
      const en = (w.meaningEn ?? '').toLowerCase()
      let score = -1
      if (py && wp === py) score = 0
      else if (viParts.includes(q.toLowerCase())) score = 1
      else if (!hasMarks && viFParts.includes(f)) score = 1.5
      else if (py && py.length >= 2 && wp.startsWith(py)) score = 2
      else if (vi.includes(q.toLowerCase())) score = 3
      else if (!hasMarks && viFParts.some((x) => x.startsWith(f + ' '))) score = 3.5
      else if (!hasMarks && new RegExp(`(^|[^a-z])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(viF)) score = 3.8
      else if (!hasMarks && viF.includes(f)) score = 4
      else if (f.length >= 3 && en.includes(f)) score = 5
      else if (w.tags.some((t) => fold(t).includes(f))) score = 6
      if (score >= 0) scored.push([score, w])
    }
  }
  return scored
    .sort((a, b) => a[0] - b[0] || (b[1].freq ?? 0) - (a[1].freq ?? 0) || a[1].hanzi.length - b[1].hanzi.length)
    .slice(0, limit)
    .map(([, w]) => w)
}
