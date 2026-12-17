import { db } from './db'
import { getSettings, setSetting } from './settings'
import type { GrammarPoint, Word } from './types'

/** Bump when public/data changes so installed apps pick up the new content. */
export const CONTENT_VERSION = 2

type SeedWord = Omit<Word, 'tags' | 'source' | 'createdAt' | 'updatedAt' | 'examples'> & { examples?: Word['examples'] }
type SeedGrammar = Omit<GrammarPoint, 'tags' | 'source' | 'createdAt' | 'updatedAt'>

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(new URL(path, document.baseURI))
  if (!res.ok) throw new Error(`${path}: ${res.status}`)
  return res.json() as Promise<T>
}

/**
 * Load built-in HSK words and grammar. New items are added; built-in items the
 * user has not edited are refreshed; user edits, tags and SRS progress are kept.
 */
export async function applySeed(words: SeedWord[], grammar: SeedGrammar[], now = Date.now()) {
  await db.transaction('rw', db.words, db.grammar, async () => {
    const existingW = new Map((await db.words.bulkGet(words.map((w) => w.id))).filter(Boolean).map((w) => [w!.id, w!]))
    await db.words.bulkPut(
      words
        .filter((w) => !existingW.get(w.id)?.edited)
        .map((w): Word => {
          const old = existingW.get(w.id)
          return {
            ...w,
            examples: w.examples ?? [],
            tags: old?.tags ?? [],
            notes: old?.notes,
            source: 'hsk',
            createdAt: old?.createdAt ?? now,
            updatedAt: old?.updatedAt ?? now,
          }
        }),
    )
    const existingG = new Map((await db.grammar.bulkGet(grammar.map((g) => g.id))).filter(Boolean).map((g) => [g!.id, g!]))
    await db.grammar.bulkPut(
      grammar
        .filter((g) => !existingG.get(g.id)?.edited)
        .map((g): GrammarPoint => {
          const old = existingG.get(g.id)
          return { ...g, tags: old?.tags ?? [], source: 'builtin', createdAt: old?.createdAt ?? now, updatedAt: old?.updatedAt ?? now }
        }),
    )
  })
}

let running: Promise<boolean> | null = null

/** Runs once per content version. Returns true when content was (re)loaded. */
export function ensureSeed(): Promise<boolean> {
  running ??= (async () => {
    const s = await getSettings()
    if ((s.contentVersion ?? 0) >= CONTENT_VERSION && (await db.words.count()) > 0) return false
    const [words, grammar] = await Promise.all([
      fetchJson<SeedWord[]>('data/hsk-words.json'),
      fetchJson<SeedGrammar[]>('data/hsk-grammar.json'),
    ])
    await applySeed(words, grammar)
    await setSetting('contentVersion', CONTENT_VERSION)
    return true
  })().finally(() => { running = null })
  return running
}
