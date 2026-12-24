import { Link } from 'react-router-dom'
import type { BookmarkType } from '../db/types'
import { BookmarkIcon } from './BookmarkButton'

/** Header button that opens the saved items of one kind. */
export default function SavedLink({ type }: { type: BookmarkType }) {
  return <Link to={`/saved?type=${type}`} className="icon-btn" aria-label="Xem mục đã lưu"><BookmarkIcon on={false} className="h-5 w-5" /></Link>
}
