/** Checking typed Chinese against the expected sentence. */

const PUNCT = /[\s\p{P}\p{S}]/gu
const DIGITS = '零一二三四五六七八九'

/** Arabic number (0–99999) written with Chinese numerals: 25 → 二十五, 2500 → 二千五百. */
export function numberToChinese(n: number): string {
  if (n < 10) return DIGITS[n]
  const units = ['', '十', '百', '千', '万']
  const ds = String(n).split('').map(Number)
  let out = ''
  let zero = false
  ds.forEach((d, i) => {
    const u = units[ds.length - 1 - i]
    if (d === 0) { zero = true; return }
    if (zero && out) out += '零'
    zero = false
    out += (d === 1 && u === '十' && i === 0 ? '' : DIGITS[d]) + u
  })
  return out
}

/**
 * What gets compared: no spaces or punctuation, Arabic numbers as Chinese
 * numerals, and 两 counted the same as 二 (so "2500" matches 两千五百).
 */
export function normalize(text: string): string {
  return text
    .replace(/\d+/g, (m) => numberToChinese(Number(m)))
    .replace(PUNCT, '')
    .replace(/两/g, '二')
}

export interface Mark {
  ch: string
  ok: boolean
}

/**
 * Character diff (longest common subsequence). `expected` marks each character
 * of the answer as heard right or missed; `typed` marks each typed character as
 * right or wrong. Punctuation in the answer is always shown as right.
 */
export function diffChars(expectedText: string, typedText: string): { ok: boolean; expected: Mark[]; typed: Mark[] } {
  const exp = [...expectedText]
  const keep = exp.map((c) => normalize(c) !== '')
  const a = exp.filter((_, i) => keep[i]).map((c) => normalize(c))
  const b = [...normalize(typedText)]
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
  const aOk = new Array<boolean>(a.length).fill(false)
  const bOk = new Array<boolean>(b.length).fill(false)
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    if (a[i] === b[j]) { aOk[i] = bOk[j] = true; i++; j++ }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++
    else j++
  }
  let k = 0
  const expected = exp.map((ch, i) => ({ ch, ok: keep[i] ? aOk[k++] : true }))
  const typed = b.map((ch, j) => ({ ch, ok: bOk[j] }))
  return { ok: a.length === b.length && aOk.every(Boolean), expected, typed }
}

/** Whether a typed word fills the blank. */
export function sameWord(answer: string, typed: string): boolean {
  return normalize(answer) === normalize(typed) && normalize(typed) !== ''
}
