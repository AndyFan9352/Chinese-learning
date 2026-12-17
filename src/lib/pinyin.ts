const TONE_MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
}

function markSyllable(syl: string): string {
  const m = /^([a-zü]+?)([0-5])$/i.exec(syl)
  if (!m) return syl
  let body = m[1].replace(/v/g, 'ü').replace(/V/g, 'Ü')
  const tone = Number(m[2])
  if (tone === 0 || tone === 5) return body
  const lower = body.toLowerCase()
  // Rules: a or e takes the mark; in "ou" the o does; otherwise the last vowel.
  let idx = lower.search(/[ae]/)
  if (idx < 0) idx = lower.indexOf('ou')
  if (idx < 0) {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ('iouü'.includes(lower[i])) { idx = i; break }
    }
  }
  if (idx < 0) return body
  const v = lower[idx]
  let marked = TONE_MARKS[v][tone - 1]
  if (body[idx] !== v) marked = marked.toUpperCase()
  body = body.slice(0, idx) + marked + body.slice(idx + 1)
  return body
}

/** "ni3 hao3" → "nǐ hǎo". Already-marked pinyin is returned unchanged. */
export function numberedToMarked(pinyin: string): string {
  return pinyin
    .trim()
    .split(/\s+/)
    .map((s) => markSyllable(s))
    .join(' ')
}

/** Lowercase, tone-mark-free, space-free form used for search and duplicate checks. */
export function pinyinKey(pinyin: string): string {
  return numberedToMarked(pinyin)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s'’-]/g, '')
    .toLowerCase()
}
