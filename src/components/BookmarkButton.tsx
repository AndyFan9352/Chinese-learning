import { useLiveQuery } from 'dexie-react-hooks'
import { setBookmark } from '../db/bookmarks'
import { db } from '../db/db'
import type { BookmarkType } from '../db/types'

export function BookmarkIcon({ on, className = 'h-[18px] w-[18px]' }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4.4L5.5 20V5.5a1 1 0 0 1 1-1Z" />
    </svg>
  )
}

/** Small ribbon at the end of a list row. Works inside a row that is itself a link. */
export default function BookmarkButton({ type, itemId, on }: { type: BookmarkType; itemId: string; on: boolean }) {
  return (
    <button
      type="button"
      aria-label={on ? 'Bỏ lưu' : 'Lưu'}
      aria-pressed={on}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBookmark(type, itemId, !on) }}
      className={`-my-1 -mr-2 flex h-10 w-9 shrink-0 items-center justify-center ${on ? 'text-red-600 dark:text-red-400' : 'text-stone-400 dark:text-slate-500'}`}
    >
      <BookmarkIcon on={on} />
    </button>
  )
}

/** "Lưu" / "Đã lưu" button for detail pages. */
export function SavedToggle({ type, itemId }: { type: BookmarkType; itemId: string }) {
  const on = useLiveQuery(async () => !!(await db.bookmarks.get(`${type}:${itemId}`))?.on, [type, itemId]) ?? false
  return (
    <button type="button" aria-pressed={on} onClick={() => setBookmark(type, itemId, !on)} className="btn-soft flex items-center gap-1.5 px-4 py-2 text-sm">
      <BookmarkIcon on={on} className={`h-4 w-4 ${on ? 'text-red-600 dark:text-red-400' : ''}`} />
      {on ? 'Đã lưu' : 'Lưu'}
    </button>
  )
}
