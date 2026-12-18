// Vietnamese word-type labels for the part-of-speech codes in the HSK list
// (ICTCLAS-style codes from complete-hsk-vocabulary).
import type { Word } from '../db/types'

export const POS_LABELS: { abbr: string; name: string }[] = [
  { abbr: 'dt', name: 'danh từ' },
  { abbr: 'đgt', name: 'động từ' },
  { abbr: 'tt', name: 'tính từ' },
  { abbr: 'pht', name: 'phó từ' },
  { abbr: 'đt', name: 'đại từ' },
  { abbr: 'st', name: 'số từ' },
  { abbr: 'lgt', name: 'lượng từ' },
  { abbr: 'gt', name: 'giới từ' },
  { abbr: 'lt', name: 'liên từ' },
  { abbr: 'trt', name: 'trợ từ' },
  { abbr: 'tht', name: 'thán từ' },
]

const CODE: Record<string, string[]> = {
  n: ['dt'], t: ['dt'], f: ['dt'], s: ['dt'], nr: ['dt'], ns: ['dt'], nz: ['dt'], nt: ['dt'],
  v: ['đgt'], vn: ['đgt', 'dt'],
  a: ['tt'], b: ['tt'], z: ['tt'], an: ['tt', 'dt'], ad: ['tt', 'pht'],
  d: ['pht'],
  q: ['lgt'], qv: ['lgt'], qt: ['lgt'],
  m: ['st'], mq: ['st'],
  r: ['đt'],
  c: ['lt'], cc: ['lt'],
  p: ['gt'],
  u: ['trt'], y: ['trt'],
  e: ['tht'],
}
const ORDER = POS_LABELS.map((l) => l.abbr)
const NAME = Object.fromEntries(POS_LABELS.map((l) => [l.abbr, l.name]))

/** Word-type abbreviations for a word, deduplicated, in source order. Accepts codes or abbreviations. */
export function posAbbrs(pos?: string[]): string[] {
  const out: string[] = []
  for (const p of pos ?? []) for (const a of CODE[p] ?? (ORDER.includes(p) ? [p] : [])) if (!out.includes(a)) out.push(a)
  return out
}

export const posName = (abbr: string) => NAME[abbr] ?? abbr

/** Separate meanings of a word (older records only have the joined summary). */
export function wordMeanings(w: Pick<Word, 'meaningVi' | 'meanings'>): string[] {
  const list = w.meanings?.map((m) => m.vi.trim()).filter(Boolean)
  if (list?.length) return list
  return w.meaningVi.split(';').map((s) => s.trim()).filter(Boolean)
}

/** Summary shown in lists: the first three meanings. */
export const summarize = (meanings: string[]) => meanings.slice(0, 3).join('; ')
