// Sync between devices through a secret GitHub gist that belongs to the user.
//
// Only the user's own data travels: words/grammar they added, edited or reset,
// readings they added, review cards, review history, reading, listening and fill-in scores,
// bookmarks and daily stats. Built-in HSK content is already
// in every copy of the app. Settings stay per device.
//
// The token and gist id live in localStorage, never in the database, so they
// are not part of JSON backups or of the gist itself.
import { db } from './db'
import { mergeTables } from './merge'
import { readAllTables, takeSnapshot } from './backup'
import type { BackupTables, Bookmark, DailyStat, DrillResult, GrammarPoint, ItemType, Reading, ReadingResult, ReviewLog, SrsCard, Word } from './types'

export const SYNC_FILE = 'hoc-tieng-trung-sync.json'
const CONFIG_KEY = 'gistSync'
const TOMBSTONE_KEY = 'syncDeleted'
const API = 'https://api.github.com'

export interface SyncConfig {
  token: string
  gistId?: string
  login?: string
  lastSyncAt?: number
  lastError?: string
}

/** One removed item: its id and when it was removed. */
export interface Tombstone { type: ItemType | 'reading'; id: string; at: number }

export interface SyncPayload {
  app: 'hoc-tieng-trung-sync'
  version: 1
  updatedAt: number
  words: Word[]
  grammar: GrammarPoint[]
  cards: SrsCard[]
  reviewLogs: ReviewLog[]
  dailyStats: DailyStat[]
  /** Added in app 3.0; older payloads have none. */
  readings: Reading[]
  readingResults: ReadingResult[]
  drillResults: DrillResult[]
  bookmarks: Bookmark[]
  deleted: Tombstone[]
}

// ---------- local config ----------

const listeners = new Set<() => void>()
export function onSyncChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
const notify = () => listeners.forEach((fn) => fn())

export function getSyncConfig(): SyncConfig | null {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null') } catch { return null }
}
function setSyncConfig(c: SyncConfig | null) {
  if (c) localStorage.setItem(CONFIG_KEY, JSON.stringify(c)); else localStorage.removeItem(CONFIG_KEY)
  notify()
}
const patchConfig = (p: Partial<SyncConfig>) => { const c = getSyncConfig(); if (c) setSyncConfig({ ...c, ...p }) }

function localTombstones(): Tombstone[] {
  try { return JSON.parse(localStorage.getItem(TOMBSTONE_KEY) ?? '[]') } catch { return [] }
}

/** Called when the user deletes a word or grammar point, so other devices delete it too. */
export function recordDeletion(type: Tombstone['type'], id: string, at = Date.now()) {
  if (typeof localStorage === 'undefined') return
  const list = localTombstones().filter((t) => !(t.type === type && t.id === id))
  list.push({ type, id, at })
  localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(list))
}

// ---------- pure helpers (tested) ----------

/** Built-in rows that the user never touched are left out: every device has them. */
const touched = (r: { source: string; edited?: boolean; createdAt: number; updatedAt: number }) =>
  r.source === 'user' || !!r.edited || r.updatedAt !== r.createdAt

export function buildPayload(t: BackupTables, deleted: Tombstone[], now = Date.now()): SyncPayload {
  return {
    app: 'hoc-tieng-trung-sync',
    version: 1,
    updatedAt: now,
    words: t.words.filter(touched),
    grammar: t.grammar.filter(touched),
    cards: t.cards,
    reviewLogs: t.reviewLogs,
    dailyStats: t.dailyStats,
    readings: (t.readings ?? []).filter(touched),
    readingResults: t.readingResults ?? [],
    drillResults: t.drillResults ?? [],
    bookmarks: t.bookmarks ?? [],
    deleted,
  }
}

export function parsePayload(text: string): SyncPayload {
  const p = JSON.parse(text) as Partial<SyncPayload>
  if (p?.app !== 'hoc-tieng-trung-sync') throw new Error('Tệp đồng bộ không đúng định dạng.')
  if ((p.version ?? 0) > 1) throw new Error('Thiết bị khác dùng phiên bản mới hơn. Hãy mở lại ứng dụng để cập nhật.')
  return {
    app: 'hoc-tieng-trung-sync', version: 1, updatedAt: p.updatedAt ?? 0,
    words: p.words ?? [], grammar: p.grammar ?? [], cards: p.cards ?? [],
    reviewLogs: p.reviewLogs ?? [], dailyStats: p.dailyStats ?? [], deleted: p.deleted ?? [],
    readings: p.readings ?? [], readingResults: p.readingResults ?? [], drillResults: p.drillResults ?? [], bookmarks: p.bookmarks ?? [],
  }
}

/** Newest tombstone per item from both sides. */
export function mergeTombstones(a: Tombstone[], b: Tombstone[]): Tombstone[] {
  const m = new Map<string, Tombstone>()
  for (const t of [...a, ...b]) {
    const k = `${t.type}:${t.id}`
    const cur = m.get(k)
    if (!cur || t.at > cur.at) m.set(k, t)
  }
  return [...m.values()]
}

export interface MergeResult {
  /** Rows to write locally (remote versions that won). */
  put: Pick<BackupTables, 'words' | 'grammar' | 'cards' | 'reviewLogs' | 'dailyStats' | 'readings' | 'readingResults' | 'drillResults' | 'bookmarks'>
  /** Local rows to remove because another device deleted them. */
  remove: { words: string[]; grammar: string[]; cards: string[]; reviewLogs: string[]; readings: string[]; readingResults: string[] }
  deleted: Tombstone[]
  changed: number
}

/** Merge remote data into local tables: newest edit / latest review wins, history is combined. */
export function mergeRemote(local: BackupTables, remote: SyncPayload, localDeleted: Tombstone[]): MergeResult {
  const deleted = mergeTombstones(localDeleted, remote.deleted)
  const merged = mergeTables(local, {
    words: remote.words, grammar: remote.grammar, cards: remote.cards,
    reviewLogs: remote.reviewLogs, dailyStats: remote.dailyStats, settings: [],
    readings: remote.readings ?? [], readingResults: remote.readingResults ?? [], drillResults: remote.drillResults ?? [], bookmarks: remote.bookmarks ?? [],
  })
  // A deletion wins over any edit made before it.
  const gone = new Set<string>()
  for (const t of deleted) {
    const rows: { id: string; updatedAt: number }[] = t.type === 'word' ? merged.words : t.type === 'reading' ? merged.readings : merged.grammar
    const row = rows.find((r) => r.id === t.id)
    if (!row || row.updatedAt <= t.at) gone.add(`${t.type}:${t.id}`)
  }
  const localSet = <T,>(rows: T[]) => new Set(rows)
  const lw = localSet(local.words), lg = localSet(local.grammar), lc = localSet(local.cards)
  const ll = localSet(local.reviewLogs), ld = localSet(local.dailyStats)
  const lr = localSet(local.readings ?? []), lrr = localSet(local.readingResults ?? []), ldr = localSet(local.drillResults ?? []), lb = localSet(local.bookmarks ?? [])
  const put = {
    words: merged.words.filter((r) => !lw.has(r) && !gone.has(`word:${r.id}`)),
    grammar: merged.grammar.filter((r) => !lg.has(r) && !gone.has(`grammar:${r.id}`)),
    cards: merged.cards.filter((r) => !lc.has(r) && !gone.has(r.id)),
    reviewLogs: merged.reviewLogs.filter((r) => !ll.has(r) && !gone.has(r.cardId)),
    dailyStats: merged.dailyStats.filter((r) => !ld.has(r) && !sameDay(r, local.dailyStats)),
    readings: merged.readings.filter((r) => !lr.has(r) && !gone.has(`reading:${r.id}`)),
    readingResults: merged.readingResults.filter((r) => !lrr.has(r) && !gone.has(`reading:${r.readingId}`)),
    drillResults: merged.drillResults.filter((r) => !ldr.has(r)),
    bookmarks: merged.bookmarks.filter((r) => !lb.has(r)),
  }
  const remove = {
    words: local.words.filter((r) => gone.has(`word:${r.id}`)).map((r) => r.id),
    grammar: local.grammar.filter((r) => gone.has(`grammar:${r.id}`)).map((r) => r.id),
    cards: local.cards.filter((r) => gone.has(r.id)).map((r) => r.id),
    reviewLogs: local.reviewLogs.filter((r) => gone.has(r.cardId)).map((r) => r.id),
    readings: (local.readings ?? []).filter((r) => gone.has(`reading:${r.id}`)).map((r) => r.id),
    readingResults: (local.readingResults ?? []).filter((r) => gone.has(`reading:${r.readingId}`)).map((r) => r.id),
  }
  const changed = Object.values(put).reduce((n, a) => n + a.length, 0) + Object.values(remove).reduce((n, a) => n + a.length, 0)
  return { put, remove, deleted, changed }
}

function sameDay(r: DailyStat, local: DailyStat[]) {
  const l = local.find((x) => x.day === r.day)
  return !!l && l.reviews === r.reviews && l.newCards === r.newCards && l.goalMet === r.goalMet && !!l.frozen === !!r.frozen && (l.readings ?? 0) === (r.readings ?? 0) && (l.drills ?? 0) === (r.drills ?? 0)
}

// ---------- GitHub ----------

export class SyncError extends Error {}

async function gh(token: string, path: string, init: RequestInit = {}) {
  let res: Response
  try {
    res = await fetch(API + path, {
      ...init,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
    })
  } catch {
    throw new SyncError('Không có mạng. Sẽ thử lại sau.')
  }
  if (res.status === 401) throw new SyncError('Token không hợp lệ hoặc đã hết hạn. Hãy kết nối lại.')
  if (res.status === 403 || res.status === 404) {
    const scopes = res.headers.get('x-oauth-scopes')
    if (scopes !== null && !scopes.split(',').map((s) => s.trim()).includes('gist')) throw new SyncError('Token chưa có quyền "gist".')
    if (res.status === 404) throw new SyncError('Không tìm thấy dữ liệu đồng bộ trên GitHub.')
    throw new SyncError('GitHub từ chối yêu cầu. Thử lại sau ít phút.')
  }
  if (!res.ok) throw new SyncError(`GitHub lỗi ${res.status}. Thử lại sau.`)
  return res
}

interface GistFile { filename: string; content?: string; truncated?: boolean; raw_url?: string }
interface Gist { id: string; files: Record<string, GistFile> }

async function readGistFile(gist: Gist): Promise<string | null> {
  const f = gist.files[SYNC_FILE]
  if (!f) return null
  if (!f.truncated && f.content !== undefined) return f.content
  // Large files come back cut off in the API; read the raw file instead.
  const res = await fetch(f.raw_url!, { cache: 'no-store' }).catch(() => null)
  if (!res?.ok) throw new SyncError('Không tải được dữ liệu đồng bộ.')
  return res.text()
}

/** Find the sync gist among the user's gists (so a second device finds the first one's data). */
async function findGist(token: string): Promise<Gist | null> {
  for (let page = 1; page <= 10; page++) {
    const list: Gist[] = await (await gh(token, `/gists?per_page=100&page=${page}`)).json()
    const hit = list.find((g) => g.files[SYNC_FILE])
    if (hit) return (await gh(token, `/gists/${hit.id}`)).json()
    if (list.length < 100) return null
  }
  return null
}

/** Check the token and remember it. Returns the GitHub user name. */
export async function connectSync(token: string): Promise<string> {
  const t = token.trim()
  if (!t) throw new SyncError('Hãy dán token vào.')
  const res = await gh(t, '/user')
  const scopes = res.headers.get('x-oauth-scopes')
  if (scopes !== null && !scopes.split(',').map((s) => s.trim()).includes('gist')) throw new SyncError('Token chưa có quyền "gist". Hãy tạo token mới và tích ô "gist".')
  const { login } = await res.json() as { login: string }
  setSyncConfig({ token: t, login })
  await takeSnapshot('Trước khi đồng bộ lần đầu')
  await syncNow()
  return login
}

/** Forget the token on this device. Data on GitHub and on this device stays. */
export function disconnectSync() { setSyncConfig(null) }

let running: Promise<number> | null = null

/** Pull, merge, push. Returns the number of local changes from other devices. */
export function syncNow(): Promise<number> {
  running ??= (async () => {
    const cfg = getSyncConfig()
    if (!cfg) return 0
    try {
      let gist: Gist | null = null
      if (cfg.gistId) {
        try { gist = await (await gh(cfg.token, `/gists/${cfg.gistId}`)).json() } catch (e) {
          if (!(e instanceof SyncError) || !e.message.startsWith('Không tìm thấy')) throw e
        }
      }
      gist ??= await findGist(cfg.token)
      const text = gist ? await readGistFile(gist) : null
      const remote = text ? parsePayload(text) : null

      let changed = 0
      let deleted = localTombstones()
      if (remote) {
        const r = mergeRemote(await readAllTables(), remote, deleted)
        deleted = r.deleted
        changed = r.changed
        if (r.changed) {
          await db.transaction('rw', [db.words, db.grammar, db.cards, db.reviewLogs, db.dailyStats, db.readings, db.readingResults, db.drillResults, db.bookmarks], async () => {
            await db.words.bulkPut(r.put.words)
            await db.grammar.bulkPut(r.put.grammar)
            await db.cards.bulkPut(r.put.cards)
            await db.reviewLogs.bulkPut(r.put.reviewLogs)
            await db.dailyStats.bulkPut(r.put.dailyStats)
            await db.words.bulkDelete(r.remove.words)
            await db.grammar.bulkDelete(r.remove.grammar)
            await db.cards.bulkDelete(r.remove.cards)
            await db.reviewLogs.bulkDelete(r.remove.reviewLogs)
            await db.readings.bulkPut(r.put.readings)
            await db.readingResults.bulkPut(r.put.readingResults)
            await db.drillResults.bulkPut(r.put.drillResults)
            await db.bookmarks.bulkPut(r.put.bookmarks)
            await db.readings.bulkDelete(r.remove.readings)
            await db.readingResults.bulkDelete(r.remove.readingResults)
          })
        }
        localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(deleted))
      }

      const payload = buildPayload(await readAllTables(), deleted)
      const body = JSON.stringify(payload)
      const same = remote && JSON.stringify({ ...remote, updatedAt: payload.updatedAt }) === body
      if (!same) {
        const files = { [SYNC_FILE]: { content: body } }
        gist = gist
          ? await (await gh(cfg.token, `/gists/${gist.id}`, { method: 'PATCH', body: JSON.stringify({ files }) })).json()
          : await (await gh(cfg.token, '/gists', {
            method: 'POST',
            body: JSON.stringify({ public: false, description: 'Học tiếng Trung — dữ liệu đồng bộ (đừng xoá)', files }),
          })).json()
      }
      patchConfig({ gistId: gist!.id, lastSyncAt: Date.now(), lastError: undefined })
      return changed
    } catch (e) {
      patchConfig({ lastError: e instanceof Error ? e.message : String(e) })
      throw e
    }
  })().finally(() => { running = null })
  return running
}

export const isSyncing = () => running !== null

let timer: ReturnType<typeof setTimeout> | undefined
/** Sync a little after the latest change (several answers in a row become one upload). */
export function requestSync(delayMs = 15_000) {
  if (typeof window === 'undefined' || !getSyncConfig()) return
  clearTimeout(timer)
  timer = setTimeout(() => { syncNow().catch(() => {}) }, delayMs)
}

/** Sync on start, when the app comes back to the screen, and right before it is hidden. */
export function startAutoSync() {
  if (getSyncConfig()) syncNow().catch(() => {})
  document.addEventListener('visibilitychange', () => {
    const cfg = getSyncConfig()
    if (!cfg) return
    if (document.visibilityState === 'visible' && Date.now() - (cfg.lastSyncAt ?? 0) > 60_000) syncNow().catch(() => {})
    if (document.visibilityState === 'hidden' && timer) { clearTimeout(timer); timer = undefined; syncNow().catch(() => {}) }
  })
}
