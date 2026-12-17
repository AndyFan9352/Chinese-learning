// Tone colors (Pleco-style convention): 1 red, 2 orange, 3 green, 4 blue, neutral gray.
const toneClass = [
  'text-stone-400 dark:text-slate-500',
  'text-red-600 dark:text-red-400',
  'text-orange-500 dark:text-orange-300',
  'text-green-600 dark:text-green-400',
  'text-blue-600 dark:text-blue-400',
]

export function toneOf(syllable: string): number {
  const marks: Record<string, number> = {
    ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
    á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
    ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
    à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
  }
  for (const ch of syllable) if (marks[ch]) return marks[ch]
  return 0
}

/** Renders hanzi with one tone color per character, given space-separated pinyin syllables. */
export function ToneHanzi({ hanzi, pinyin, className = '' }: { hanzi: string; pinyin: string; className?: string }) {
  const syl = pinyin.split(/\s+/)
  return (
    <span className={`hanzi ${className}`}>
      {[...hanzi].map((c, i) => (
        <span key={i} className={toneClass[toneOf(syl[i] ?? '')]}>{c}</span>
      ))}
    </span>
  )
}

export function TonePinyin({ pinyin, className = '' }: { pinyin: string; className?: string }) {
  return (
    <span className={className}>
      {pinyin.split(/\s+/).map((s, i) => (
        <span key={i} className={toneClass[toneOf(s)]}>{s}{' '}</span>
      ))}
    </span>
  )
}
