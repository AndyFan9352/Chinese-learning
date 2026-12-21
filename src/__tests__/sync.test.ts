import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db/db'
import { readAllTables } from '../db/backup'
import { buildPayload, mergeRemote, parsePayload, SYNC_FILE, syncNow, type SyncPayload } from '../db/sync'
import type { BackupTables, ReviewLog, SrsCard, Word } from '../db/types'

const word = (id: string, over: Partial<Word> = {}): Word => ({ id, hanzi: id, pinyin: 'a', meaningVi: 'x', tags: [], examples: [], source: 'hsk', createdAt: 0, updatedAt: 0, ...over })
const card = (id: string, last: number, reps = 1): SrsCard => ({ id: `word:${id}`, itemType: 'word', itemId: id, due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 1, learning_steps: 0, reps, lapses: 0, state: 2, last_review: last })
const log = (id: string, cardId: string): ReviewLog => ({ id, cardId, rating: 3, reviewedAt: 1, day: '2026-12-18', stateBefore: 0 })
const tables = (p: Partial<BackupTables> = {}): BackupTables => ({ words: [], grammar: [], cards: [], reviewLogs: [], dailyStats: [], settings: [], ...p })
const payload = (p: Partial<SyncPayload> = {}): SyncPayload => ({ ...buildPayload(tables(), [], 1), ...p })

describe('sync merge', () => {
  it('only sends words the user added or changed', () => {
    const p = buildPayload(tables({ words: [word('a'), word('b', { source: 'user' }), word('c', { edited: true, updatedAt: 5 }), word('d', { updatedAt: 9 })] }), [])
    expect(p.words.map((w) => w.id)).toEqual(['b', 'c', 'd'])
  })
  it('newest edit and latest review win; history is combined', () => {
    const local = tables({ words: [word('a', { meaningVi: 'cũ', edited: true, updatedAt: 1 })], cards: [card('a', 10)], reviewLogs: [log('l1', 'word:a')] })
    const remote = payload({ words: [word('a', { meaningVi: 'mới', edited: true, updatedAt: 2 }), word('u', { source: 'user' })], cards: [card('a', 5)], reviewLogs: [log('l1', 'word:a'), log('l2', 'word:a')] })
    const r = mergeRemote(local, remote, [])
    expect(r.put.words.map((w) => w.meaningVi)).toEqual(['mới', 'x'])
    expect(r.put.cards).toEqual([])
    expect(r.put.reviewLogs.map((l) => l.id)).toEqual(['l2'])
  })
  it('a deletion on another device removes the word, its card and history', () => {
    const local = tables({ words: [word('u', { source: 'user', updatedAt: 3 })], cards: [card('u', 1)], reviewLogs: [log('l1', 'word:u')] })
    const r = mergeRemote(local, payload({ deleted: [{ type: 'word', id: 'u', at: 4 }] }), [])
    expect(r.remove).toEqual({ words: ['u'], grammar: [], cards: ['word:u'], reviewLogs: ['l1'], readings: [], readingResults: [] })
    // an edit made after the deletion keeps the word
    const r2 = mergeRemote(tables({ words: [word('u', { source: 'user', updatedAt: 9 })] }), payload({ deleted: [{ type: 'word', id: 'u', at: 4 }] }), [])
    expect(r2.remove.words).toEqual([])
  })
  it('rejects files that are not sync data', () => {
    expect(() => parsePayload('{"app":"x"}')).toThrow()
  })
})

describe('syncNow with GitHub', () => {
  beforeEach(async () => {
    await db.delete(); await db.open()
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
  })
  it('pulls the other device data, merges and uploads the result', async () => {
    await db.words.put(word('mine', { source: 'user', updatedAt: 1 }))
    localStorage.setItem('gistSync', JSON.stringify({ token: 't', gistId: 'g1' }))
    const remote = payload({ words: [word('theirs', { source: 'user', updatedAt: 2 })], reviewLogs: [log('r1', 'word:theirs')] })
    let uploaded: SyncPayload | null = null
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        uploaded = JSON.parse(JSON.parse(init.body as string).files[SYNC_FILE].content)
        return new Response(JSON.stringify({ id: 'g1', files: {} }))
      }
      expect(url).toContain('/gists/g1')
      return new Response(JSON.stringify({ id: 'g1', files: { [SYNC_FILE]: { filename: SYNC_FILE, content: JSON.stringify(remote) } } }))
    }))
    expect(await syncNow()).toBe(2)
    const t = await readAllTables()
    expect(t.words.map((w) => w.id).sort()).toEqual(['mine', 'theirs'])
    expect(uploaded!.words.map((w) => w.id).sort()).toEqual(['mine', 'theirs'])
    expect(JSON.parse(localStorage.getItem('gistSync')!).lastSyncAt).toBeGreaterThan(0)
    vi.unstubAllGlobals()
  })
})
