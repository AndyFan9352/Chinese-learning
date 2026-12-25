import type { WordPattern } from './types'

let cache: Promise<Record<string, WordPattern[]>> | undefined

/** Sentence patterns per word ship as JSON next to the app (cached offline by the service worker). */
export function loadWordPatterns(): Promise<Record<string, WordPattern[]>> {
  if (!cache) {
    cache = fetch('data/word-patterns.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<Record<string, WordPattern[]>>
    })
    cache.catch(() => { cache = undefined })
  }
  return cache
}
