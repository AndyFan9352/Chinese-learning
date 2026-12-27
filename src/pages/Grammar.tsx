import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import MemoryBadge from '../components/MemoryBadge'
import PageHeader from '../components/PageHeader'
import BookmarkButton from '../components/BookmarkButton'
import SavedLink from '../components/SavedLink'
import StudySwitch from '../components/StudySwitch'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'

export default function Grammar() {
  const [level, setLevel] = useState(1)
  const saved = useBookmarks('grammar')
  const all = useLiveQuery(() => db.grammar.toArray(), [])
  const points = all?.filter((g) => (level === 0 ? g.source === 'user' : g.hsk === level))
  // Levels above 2 appear once a story has brought in a point of that level.
  const levels = [...new Set([1, 2, ...(all ?? []).flatMap((g) => (g.source === 'builtin' && g.hsk ? [g.hsk] : []))])].sort()
  const cards = useLiveQuery(async () => new Map((await db.cards.where('itemType').equals('grammar').toArray()).map((c) => [c.itemId, c])), [])
  const sorted = points?.slice().sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.title.localeCompare(b.title))
  return (
    <>
      <StudySwitch />
      <PageHeader title="Ngữ pháp" sub="Điểm ngữ pháp cốt lõi và ghi chú của bạn" action={<span className="flex gap-2"><SavedLink type="grammar" /><Link to="/grammar/new" className="icon-btn text-2xl font-light" aria-label="Thêm ngữ pháp">+</Link></span>} />
      <LevelTabs levels={[...levels, 0]} value={level} onChange={setLevel} />
      {!sorted ? null : sorted.length === 0 ? (
        level === 0 ? (
          <div className="card card-blush p-5 text-center">
            <p className="text-lg font-light">Chưa có ngữ pháp nào của bạn</p>
            <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">Ghi lại cấu trúc bạn gặp, kèm ví dụ và bài tập để ôn mỗi ngày.</p>
            <Link to="/grammar/new" className="btn-dark mt-4 block py-3.5">+ Thêm ngữ pháp</Link>
          </div>
        ) : (
          <p className="card p-4 text-sm">Đang tải dữ liệu ngữ pháp…</p>
        )
      ) : (
        <ul className="card overflow-hidden">
          {sorted.map((g, i) => (
            <li key={g.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
              <Link to={`/grammar/${g.id}`} className="flex items-start gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
                <span className="mt-0.5 w-6 shrink-0 text-right text-sm text-stone-400">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{g.title}</span>
                  <span className="block truncate text-sm text-stone-500 dark:text-slate-400">{g.pattern}</span>
                </span>
                {cards?.get(g.id) && <MemoryBadge card={cards.get(g.id)} compact />}
                <BookmarkButton type="grammar" itemId={g.id} on={saved.has(g.id)} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
