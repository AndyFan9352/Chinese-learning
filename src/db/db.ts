import Dexie, { type EntityTable } from 'dexie'
import type { DailyStat, GrammarPoint, ReviewLog, SettingRow, Snapshot, SrsCard, Word } from './types'

export class AppDB extends Dexie {
  words!: EntityTable<Word, 'id'>
  grammar!: EntityTable<GrammarPoint, 'id'>
  cards!: EntityTable<SrsCard, 'id'>
  reviewLogs!: EntityTable<ReviewLog, 'id'>
  dailyStats!: EntityTable<DailyStat, 'day'>
  settings!: EntityTable<SettingRow, 'key'>
  snapshots!: EntityTable<Snapshot, 'id'>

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
  }
}

export const db = new AppDB()

/** Tables that are part of the user's data (everything except snapshots). */
export const DATA_TABLES = ['words', 'grammar', 'cards', 'reviewLogs', 'dailyStats', 'settings'] as const
