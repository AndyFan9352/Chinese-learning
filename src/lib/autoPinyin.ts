// Pinyin for readings the user pastes in. pinyin-pro is loaded only when needed.
const PUNCT: Record<string, string> = { '。': '.', '，': ',', '？': '?', '！': '!', '：': ':', '；': ';', '、': ',', '“': '"', '”': '"', '"': '"', '（': '(', '）': ')' }
const ERHUA_HOSTS = '哪这那点玩会块空事边下'

/** Tidy pinyin-pro output: ASCII punctuation, erhua (diǎnr), capitalised sentences. */
export function tidyPinyin(zh: string, syllables: string[]): string {
  const chars = [...zh]
  const out: string[] = []
  let quoteOpen = false
  chars.forEach((ch, i) => {
    const s = syllables[i]?.trim() ?? ch
    const p = PUNCT[ch]
    if (p) {
      const opens = p === '(' || (p === '"' && !quoteOpen)
      if (p === '"') quoteOpen = !quoteOpen
      if (opens) out.push(p)
      else if (out.length) out[out.length - 1] += p
      return
    }
    if (ch === '儿' && i > 0 && ERHUA_HOSTS.includes(chars[i - 1]) && out.length) { out[out.length - 1] += 'r'; return }
    if (/\s/.test(ch)) return
    const prev = out[out.length - 1]
    if (prev === '"' || prev === '(') out[out.length - 1] += s
    else out.push(s)
  })
  const text = out.join(' ').replace(/(^|[.?!]\s+)([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])/g, (_, a: string, b: string) => a + b.toUpperCase())
  return text
}

export async function autoPinyin(lines: string[]): Promise<string[]> {
  const { pinyin } = await import('pinyin-pro')
  return lines.map((zh) => tidyPinyin(zh, pinyin(zh, { type: 'array', nonZh: 'spaced' })))
}
