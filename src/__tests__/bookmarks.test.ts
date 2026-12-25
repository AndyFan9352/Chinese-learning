import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildBackup, importBackup, parseBackup, readAllTables } from '../db/backup'
import { setBookmark } from '../db/bookmarks'
import { db } from '../db/db'
import { finishDrill, latestDrillResults, updateMissed, wrongLeft } from '../db/drills'
import { deleteWord } from '../db/edit'
import { mergeTables } from '../db/merge'
import { buildPayload, mergeRemote, parsePayload } from '../db/sync'
import type { Drill } from '../db/types'
import { correctCount, missedItems } from '../lib/drillRun'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('bookmarks', () => {
  it('survive a backup, and older backups without them still load', async () => {
    await setBookmark('word', 'w1', true)
    const file = parseBackup(JSON.stringify(await buildBackup()))
    await db.bookmarks.clear()
    await importBackup(file, 'merge')
    expect((await db.bookmarks.toArray()).map((b) => b.id)).toEqual(['word:w1'])
    const old = JSON.parse(JSON.stringify(file))
    delete old.tables.bookmarks
    await importBackup(parseBackup(JSON.stringify(old)), 'merge')
    expect(await db.bookmarks.count()).toBe(1)
  })
  it('sync both saving and removing, newest wins', async () => {
    await setBookmark('listen', 'l1-01', true, 10)
    const on = parsePayload(JSON.stringify(buildPayload(await readAllTables(), [])))
    expect(on.bookmarks).toHaveLength(1)
    await setBookmark('listen', 'l1-01', false, 20)
    expect(mergeRemote(await readAllTables(), on, []).put.bookmarks).toEqual([])
    const off = buildPayload(await readAllTables(), [])
    await setBookmark('listen', 'l1-01', true, 15)
    expect(mergeRemote(await readAllTables(), off, []).put.bookmarks.map((b) => b.on)).toEqual([false])
  })
  it('go away with a deleted word', async () => {
    await db.words.add({ id: 'u', hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi', tags: [], examples: [], source: 'user', createdAt: 0, updatedAt: 0 })
    await setBookmark('word', 'u', true)
    await deleteWord('u')
    expect((await db.bookmarks.get('word:u'))!.on).toBe(false)
  })
})

describe('redoing wrong sentences', () => {
  const d = { id: 'x', kind: 'listen', hsk: 1, order: 1, title: '', topic: '', items: [1, 2, 3, 4] } as unknown as Drill
  it('counts a sentence fixed after a mistake as right but still worth redoing', () => {
    const marks = { 0: 'ok', 1: 'fixed', 2: 'shown', 3: 'ok' } as const
    expect(correctCount(marks)).toBe(3)
    expect(missedItems(marks)).toEqual([1, 2])
  })
  it('keeps score and points, and the shorter list wins when merging', async () => {
    const r = await finishDrill(d, 3, [1, 2])
    const before = await readAllTables()
    await updateMissed(r.id, [2])
    const after = await readAllTables()
    expect(after.drillResults).toEqual([{ ...r, missed: [2] }])
    expect(after.dailyStats[0].drills).toBe(1)
    expect(mergeTables(before, after).drillResults[0].missed).toEqual([2])
    expect(mergeTables(after, before).drillResults[0].missed).toEqual([2])
    const again = await finishDrill(d, 4, [], r.doneAt + 5)
    expect(latestDrillResults(await db.drillResults.toArray()).get('x')!.id).toBe(again.id)
  })
})

it('knows what is left to fix in a finished lesson', () => {
  const r = (correct: number, missed?: number[]) => ({ id: 'r', drillId: 'x', kind: 'listen', day: '2026-12-24', doneAt: 1, correct, total: 10, missed }) as const
  expect(wrongLeft()).toBe(0)
  expect(wrongLeft({ ...r(8, [1, 2]), missed: [1, 2] })).toBe(2)
  expect(wrongLeft({ ...r(8), missed: [] })).toBe(0)
  const old = { ...r(8), missed: undefined }
  expect(wrongLeft(old, old)).toBe('unknown')
  expect(wrongLeft(old, { ...r(10), missed: undefined })).toBe(0)
})
