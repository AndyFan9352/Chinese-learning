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
