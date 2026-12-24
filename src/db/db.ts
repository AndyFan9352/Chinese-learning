import Dexie, { type EntityTable } from 'dexie'
import type { Bookmark, DailyStat, DrillResult, GrammarPoint, Reading, ReadingResult, ReviewLog, SettingRow, Snapshot, SrsCard, Word } from './types'

export class AppDB extends Dexie {
  words!: EntityTable<Word, 'id'>
  grammar!: EntityTable<GrammarPoint, 'id'>
  cards!: EntityTable<SrsCard, 'id'>
  reviewLogs!: EntityTable<ReviewLog, 'id'>
  dailyStats!: EntityTable<DailyStat, 'day'>
  settings!: EntityTable<SettingRow, 'key'>
  snapshots!: EntityTable<Snapshot, 'id'>
  readings!: EntityTable<Reading, 'id'>
  readingResults!: EntityTable<ReadingResult, 'id'>
  drillResults!: EntityTable<DrillResult, 'id'>
  bookmarks!: EntityTable<Bookmark, 'id'>

  constructor(name = 'hoc-tieng-trung') {
    super(name)
    this.version(1).stores({
      words: 'id, hanzi, pinyin, hsk, *tags, source, updatedAt',
      grammar: 'id, hsk, *tags, source, updatedAt',
      cards: 'id, [itemType+itemId], itemType, due, state',
      reviewLogs: 'id, cardId, day, reviewedAt',
      dailyStats: 'day',
      settings: 'key',
      snapshots: '++id, createdAt',
    })
    this.version(2).stores({
      readings: 'id, hsk, source, updatedAt',
      readingResults: 'id, readingId, day',
    })
    this.version(3).stores({
      drillResults: 'id, drillId, day',
    })
    this.version(4).stores({
      bookmarks: 'id, type',
    })
  }
}

export const db = new AppDB()

/** Tables that are part of the user's data (everything except snapshots). */
export const DATA_TABLES = ['words', 'grammar', 'cards', 'reviewLogs', 'dailyStats', 'settings', 'readings', 'readingResults', 'drillResults', 'bookmarks'] as const
