// Pronunciation through the browser's built-in speech engine (free, offline on iOS).

let cached: SpeechSynthesisVoice | null | undefined

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices()
  const zh = voices.filter((v) => /^zh[-_]CN/i.test(v.lang) || /^cmn/i.test(v.lang))
  // Prefer local voices (work offline), then any Mandarin voice.
  return zh.find((v) => v.localService) ?? zh[0] ?? voices.find((v) => /^zh/i.test(v.lang) && !/HK|TW/i.test(v.lang)) ?? null
}

export function ttsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** Resolves with the Mandarin voice, or null if the device has none. */
export function getChineseVoice(): Promise<SpeechSynthesisVoice | null> {
  if (!ttsSupported()) return Promise.resolve(null)
  if (cached !== undefined) return Promise.resolve(cached)
  return new Promise((resolve) => {
    const done = () => {
      const v = pickVoice()
      if (v || speechSynthesis.getVoices().length) cached = v
      resolve(v)
    }
    if (speechSynthesis.getVoices().length) return done()
    speechSynthesis.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500) // iOS sometimes never fires voiceschanged
  })
}

export async function speak(text: string, rate = 0.85): Promise<boolean> {
  if (!ttsSupported()) return false
  const voice = await getChineseVoice()
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'zh-CN'
  if (voice) u.voice = voice
  u.rate = rate
  speechSynthesis.speak(u)
  return !!voice
}

/** Read several lines one after another. Returns a function that stops reading. */
export async function speakAll(texts: string[], onDone?: () => void, rate = 0.85, onLine?: (i: number) => void): Promise<() => void> {
  if (!ttsSupported() || !texts.length) { onDone?.(); return () => {} }
  const voice = await getChineseVoice()
  speechSynthesis.cancel()
  let stopped = false
  texts.forEach((t, i) => {
    const u = new SpeechSynthesisUtterance(t)
    u.lang = 'zh-CN'
    if (voice) u.voice = voice
    u.rate = rate
    if (onLine) u.onstart = () => { if (!stopped) onLine(i) }
    if (i === texts.length - 1) u.onend = () => { if (!stopped) onDone?.() }
    speechSynthesis.speak(u)
  })
  return () => { stopped = true; speechSynthesis.cancel(); onDone?.() }
}
