import { db, DATA_TABLES } from './db'
import { mergeTables } from './merge'
import { setSetting } from './settings'
import { BACKUP_APP, BACKUP_VERSION, type BackupFile, type BackupTables } from './types'

const MAX_SNAPSHOTS = 5

export async function readAllTables(): Promise<BackupTables> {
  const [words, grammar, cards, reviewLogs, dailyStats, settings, readings, readingResults, drillResults, bookmarks] = await Promise.all([
    db.words.toArray(),
    db.grammar.toArray(),
    db.cards.toArray(),
    db.reviewLogs.toArray(),
    db.dailyStats.toArray(),
    db.settings.toArray(),
    db.readings.toArray(),
    db.readingResults.toArray(),
    db.drillResults.toArray(),
    db.bookmarks.toArray(),
  ])
  return { words, grammar, cards, reviewLogs, dailyStats, settings, readings, readingResults, drillResults, bookmarks }
}

export async function buildBackup(): Promise<BackupFile> {
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: Date.now(), tables: await readAllTables() }
}

export function backupFileName(at = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `tieng-trung-backup-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}.json`
}

export class BackupError extends Error {}

/** Parse and validate a backup file; throws BackupError with a Vietnamese message. */
export function parseBackup(text: string): BackupFile {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('Tệp không phải JSON hợp lệ.')
  }
  const f = data as Partial<BackupFile>
  if (!f || f.app !== BACKUP_APP || typeof f.version !== 'number' || !f.tables) {
    throw new BackupError('Đây không phải tệp sao lưu của ứng dụng này.')
  }
  if (f.version > BACKUP_VERSION) {
    throw new BackupError('Tệp sao lưu được tạo bởi phiên bản mới hơn. Hãy cập nhật ứng dụng.')
  }
  const t = f.tables as Partial<BackupTables>
  for (const name of DATA_TABLES) {
    if (t[name] !== undefined && !Array.isArray(t[name])) throw new BackupError(`Bảng "${name}" bị lỗi.`)
  }
  return {
    app: BACKUP_APP,
    version: f.version,
    exportedAt: Number(f.exportedAt) || 0,
    tables: {
      words: t.words ?? [],
      grammar: t.grammar ?? [],
      cards: t.cards ?? [],
      reviewLogs: t.reviewLogs ?? [],
      dailyStats: t.dailyStats ?? [],
      settings: t.settings ?? [],
      readings: t.readings ?? [],
      readingResults: t.readingResults ?? [],
      drillResults: t.drillResults ?? [],
      bookmarks: t.bookmarks ?? [],
    },
  }
}

export function summarize(t: BackupTables) {
  return { words: t.words.length, grammar: t.grammar.length, cards: t.cards.length, reviews: t.reviewLogs.length }
}

/** Save a snapshot of current data inside the app (keeps the newest few). */
export async function takeSnapshot(reason: string) {
  const data = await buildBackup()
  await db.snapshots.add({ createdAt: data.exportedAt, reason, data })
  const ids = await db.snapshots.orderBy('createdAt').reverse().primaryKeys()
  if (ids.length > MAX_SNAPSHOTS) await db.snapshots.bulkDelete(ids.slice(MAX_SNAPSHOTS))
}

async function writeTables(t: BackupTables) {
  await db.transaction('rw', [db.words, db.grammar, db.cards, db.reviewLogs, db.dailyStats, db.settings, db.readings, db.readingResults, db.drillResults, db.bookmarks], async () => {
    await Promise.all(DATA_TABLES.map((n) => db[n].clear()))
    await db.words.bulkPut(t.words)
    await db.grammar.bulkPut(t.grammar)
    await db.cards.bulkPut(t.cards)
    await db.reviewLogs.bulkPut(t.reviewLogs)
    await db.dailyStats.bulkPut(t.dailyStats)
    await db.settings.bulkPut(t.settings)
    await db.readings.bulkPut(t.readings ?? [])
    await db.readingResults.bulkPut(t.readingResults ?? [])
    await db.drillResults.bulkPut(t.drillResults ?? [])
    await db.bookmarks.bulkPut(t.bookmarks ?? [])
  })
}

export type ImportMode = 'merge' | 'replace'

/** Import a backup. Always snapshots current data first. */
export async function importBackup(file: BackupFile, mode: ImportMode) {
  await takeSnapshot(mode === 'merge' ? 'Trước khi gộp dữ liệu' : 'Trước khi thay thế dữ liệu')
  const next = mode === 'merge' ? mergeTables(await readAllTables(), file.tables) : file.tables
  await writeTables(next)
}

export async function restoreSnapshot(id: number) {
  const snap = await db.snapshots.get(id)
  if (!snap) throw new BackupError('Không tìm thấy bản sao lưu.')
  await takeSnapshot('Trước khi khôi phục bản tự động')
  await writeTables(snap.data.tables)
}

/**
 * Hand the backup to the user. On iPhone the share sheet ("Lưu vào Tệp") is the
 * reliable path from a home-screen app; elsewhere fall back to a download.
 */
export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const data = await buildBackup()
  const name = backupFileName()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const file = new File([blob], name, { type: 'application/json' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled'
      throw e
    }
    await setSetting('lastBackupAt', Date.now())
    return 'shared'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  await setSetting('lastBackupAt', Date.now())
  return 'downloaded'
}
