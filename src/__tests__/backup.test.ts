import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildBackup, importBackup, parseBackup, restoreSnapshot, BackupError } from '../db/backup'
import { previewCsv, commitCsv } from '../db/csvImport'
import { db } from '../db/db'
import { mergeTables } from '../db/merge'
import type { BackupTables, SrsCard, Word } from '../db/types'

const word = (id: string, updatedAt: number, meaningVi = 'x'): Word => ({
  id, hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi, tags: [], examples: [], source: 'user', createdAt: 0, updatedAt,
})
const card = (id: string, last_review: number, reps: number): SrsCard => ({
  id, itemType: 'word', itemId: id, due: 0, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 0,
  learning_steps: 0, reps, lapses: 0, state: 2, last_review,
})
const empty = (): BackupTables => ({ words: [], grammar: [], cards: [], reviewLogs: [], dailyStats: [], settings: [] })

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('mergeTables', () => {
  it('keeps the newest edit and the most recent review', () => {
    const a = { ...empty(), words: [word('w1', 10, 'old')], cards: [card('c1', 100, 3)] }
    const b = { ...empty(), words: [word('w1', 20, 'new'), word('w2', 1)], cards: [card('c1', 50, 9)] }
    const m = mergeTables(a, b)
    expect(m.words.find((w) => w.id === 'w1')!.meaningVi).toBe('new')
    expect(m.words).toHaveLength(2)
    expect(m.cards[0].reps).toBe(3)
  })
  it('does not double count daily stats when re-importing', () => {
    const a = { ...empty(), dailyStats: [{ day: '2026-12-17', reviews: 30, newCards: 5, goalMet: true }] }
    const m = mergeTables(a, a)
    expect(m.dailyStats).toEqual(a.dailyStats)
  })
  it('keeps local settings but the later backup time', () => {
    const a = { ...empty(), settings: [{ key: 'newPerDay' as const, value: 10 }, { key: 'lastBackupAt' as const, value: 5 }] }
    const b = { ...empty(), settings: [{ key: 'newPerDay' as const, value: 50 }, { key: 'lastBackupAt' as const, value: 9 }] }
    const m = mergeTables(a, b)
    expect(m.settings.find((s) => s.key === 'newPerDay')!.value).toBe(10)
    expect(m.settings.find((s) => s.key === 'lastBackupAt')!.value).toBe(9)
  })
})

describe('backup round trip', () => {
  it('rejects foreign files', () => {
    expect(() => parseBackup('{"foo":1}')).toThrow(BackupError)
    expect(() => parseBackup('not json')).toThrow(BackupError)
  })

  it('replace snapshots first and can be undone', async () => {
    await db.words.add(word('mine', 1))
    const file = parseBackup(JSON.stringify({ app: 'hoc-tieng-trung', version: 1, exportedAt: 1, tables: { ...empty(), words: [word('theirs', 1)] } }))
    await importBackup(file, 'replace')
    expect((await db.words.toArray()).map((w) => w.id)).toEqual(['theirs'])
    const snaps = await db.snapshots.toArray()
    expect(snaps).toHaveLength(1)
    await restoreSnapshot(snaps[0].id!)
    expect((await db.words.toArray()).map((w) => w.id)).toEqual(['mine'])
  })

  it('merge keeps both sides', async () => {
    await db.words.add(word('mine', 1))
    const exported = await buildBackup()
    exported.tables.words = [word('theirs', 1)]
    await importBackup(parseBackup(JSON.stringify(exported)), 'merge')
    expect((await db.words.toArray()).map((w) => w.id).sort()).toEqual(['mine', 'theirs'])
  })
})

describe('CSV import', () => {
  it('adds words, converts pinyin, skips duplicates', async () => {
    await db.words.add(word('w', 1))
    const p = await previewCsv('hanzi,pinyin,meaning_vi,hsk,tags\n你好,ni3 hao3,xin chào,1,a\n谢谢,xie4 xie5,cảm ơn,1,bài 1;lễ phép\n谢谢,xiè xie,cảm ơn,1,\n,x,y,,\n')
    expect(p.duplicates).toEqual(['你好', '谢谢'])
    expect(p.errors).toHaveLength(1)
    expect(p.words).toHaveLength(1)
    expect(p.words[0]).toMatchObject({ pinyin: 'xiè xie', hsk: 1, tags: ['bài 1', 'lễ phép'] })
    await commitCsv(p.words)
    expect(await db.words.count()).toBe(2)
  })
  it('requires the core columns', async () => {
    const p = await previewCsv('foo,bar\n1,2\n')
    expect(p.errors[0]).toMatch(/hanzi/)
  })
})
