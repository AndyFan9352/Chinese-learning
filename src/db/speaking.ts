import type { SpeakLesson } from './types'

let cache: Promise<SpeakLesson[]> | undefined

/** Speaking lessons ship as JSON next to the app (cached offline by the service worker). */
export function loadSpeaking(): Promise<SpeakLesson[]> {
  if (!cache) {
    cache = fetch('data/speaking.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<SpeakLesson[]>
    })
    cache.catch(() => { cache = undefined })
  }
  return cache
}

/** What is read aloud in a topic, in the order of its recording (speak_texts in scripts/recorded.py). */
export const speakTexts = (l: SpeakLesson): string[] => [
  ...l.conversations.flatMap((c) => c.lines.map((x) => x.zh)),
  ...l.words.flatMap((w) => [w.hanzi, w.example.zh]),
  ...l.grammar.flatMap((g) => g.examples.map((e) => e.zh)),
]

/** Where each part starts in speakTexts(). */
export function speakStarts(l: SpeakLesson) {
  let n = 0
  const conversations = l.conversations.map((c) => { const at = n; n += c.lines.length; return at })
  const words = n
  n += 2 * l.words.length
  const grammar = l.grammar.map((g) => { const at = n; n += g.examples.length; return at })
  return { conversations, words, grammar }
}
