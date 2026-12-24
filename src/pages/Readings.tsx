import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import BookmarkButton from '../components/BookmarkButton'
import SavedLink from '../components/SavedLink'
import StudySwitch from '../components/StudySwitch'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'
import { readingOrder } from '../db/readings'
import type { ReadingResult } from '../db/types'

/** Best score per reading. */
function bestScores(results: ReadingResult[]) {
  const m = new Map<string, ReadingResult>()
  for (const r of results) {
    const cur = m.get(r.readingId)
    if (!cur || r.correct / (r.total || 1) > cur.correct / (cur.total || 1)) m.set(r.readingId, r)
  }
  return m
}

export default function Readings() {
  const [level, setLevel] = useState(1)
  const saved = useBookmarks('reading')
  const list = useLiveQuery(
    () => (level === 0 ? db.readings.where('source').equals('user').toArray() : db.readings.where('hsk').equals(level).filter((r) => r.source === 'builtin').toArray()),
    [level],
  )
  const best = useLiveQuery(async () => bestScores(await db.readingResults.toArray()), [])
  const sorted = list?.slice().sort(readingOrder)
  const done = sorted?.filter((r) => best?.has(r.id)).length ?? 0
  return (
    <>
      <StudySwitch />
      <PageHeader
        title="Bài đọc"
        sub={sorted && level !== 0 ? `Đã làm ${done}/${sorted.length} bài · theo chủ đề HSK` : 'Đọc, nghe và trả lời câu hỏi'}
        action={<span className="flex gap-2"><SavedLink type="reading" /><Link to="/reading/new" className="icon-btn text-2xl font-light" aria-label="Thêm bài đọc">+</Link></span>}
      />
      <LevelTabs levels={[1, 2, 0]} value={level} onChange={setLevel} />
      {!sorted ? null : sorted.length === 0 ? (
        level === 0 ? (
          <div className="card card-blush p-5 text-center">
            <p className="text-lg font-light">Chưa có bài đọc nào của bạn</p>
            <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">Dán một đoạn văn tiếng Trung, ứng dụng tự tạo pinyin. Bài của bạn chỉ lưu trên máy bạn.</p>
            <Link to="/reading/new" className="btn-dark mt-4 block py-3.5">+ Thêm bài đọc</Link>
          </div>
        ) : (
          <p className="card p-4 text-sm">Đang tải bài đọc…</p>
        )
      ) : (
        <ul className="card overflow-hidden">
          {sorted.map((r, i) => {
            const b = best?.get(r.id)
            return (
              <li key={r.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
                <Link to={`/reading/${r.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
                  <span className="w-6 shrink-0 text-right text-sm text-stone-400">{r.order ?? i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.topic}</span>
                    <span className="hanzi block truncate text-sm text-stone-500 dark:text-slate-400">
                      {r.title}{r.lines.some((l) => l.speaker) && <span className="ml-2 font-sans text-xs text-stone-400">· hội thoại</span>}
                    </span>
                  </span>
                  {b && (
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${b.correct === b.total ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-white/70 text-stone-600 dark:bg-white/10 dark:text-slate-300'}`}>
                      ✓ {b.correct}/{b.total}
                    </span>
                  )}
                  <BookmarkButton type="reading" itemId={r.id} on={saved.has(r.id)} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
