import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { requestSync } from './sync'
import type { BookmarkType } from './types'

const NONE = new Set<string>()

/** Save an item to find it again later, or take it off the list. */
export async function setBookmark(type: BookmarkType, itemId: string, on: boolean, now = Date.now()) {
  const id = `${type}:${itemId}`
  if (!on && !(await db.bookmarks.get(id))) return
  await db.bookmarks.put({ id, type, itemId, on, updatedAt: now })
  requestSync()
}

/** Ids of the saved items of one kind. */
export function useBookmarks(type: BookmarkType): Set<string> {
  return useLiveQuery(async () => new Set((await db.bookmarks.where('type').equals(type).toArray()).filter((b) => b.on).map((b) => b.itemId)), [type]) ?? NONE
}
