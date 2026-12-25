import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import LevelTabs from '../components/LevelTabs'
import PageHeader from '../components/PageHeader'
import BookmarkButton from '../components/BookmarkButton'
import SavedLink from '../components/SavedLink'
import StudySwitch from '../components/StudySwitch'
import { useBookmarks } from '../db/bookmarks'
import { db } from '../db/db'
import { bestDrillScores, DRILL_PATH, latestDrillResults, loadDrills, wrongLeft } from '../db/drills'
import type { Drill, DrillKind } from '../db/types'
import { drillPlace, useUnfinished } from '../lib/unfinished'

const TEXT: Record<DrillKind, { title: string; sub: string }> = {
  listen: { title: 'Nghe chép', sub: 'Nghe từng câu và gõ lại cả câu' },
  cloze: { title: 'Điền từ', sub: 'Chạm vào câu để nghe, gõ từ còn thiếu' },
}

/** List of built-in listening or fill-in lessons for one level, with best scores. */
export default function DrillList({ kind }: { kind: DrillKind }) {
  const [params, setParams] = useSearchParams()
  const level = Number(params.get('level') ?? 1)
  const [all, setAll] = useState<Drill[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    loadDrills(kind).then((d) => live && setAll(d)).catch(() => live && setError(true))
    return () => { live = false }
  }, [kind])
  const saved = useBookmarks(kind)
  const unfinished = useUnfinished()
  const results = useLiveQuery(() => db.drillResults.toArray(), [])
  const best = results && bestDrillScores(results)
  const latest = results && latestDrillResults(results)
  const list = all?.filter((d) => d.hsk === level).sort((a, b) => a.order - b.order)
  const done = list?.filter((d) => best?.has(d.id)).length ?? 0
  const sentences = list?.reduce((n, d) => n + d.items.length, 0) ?? 0
  return (
    <>
      <StudySwitch />
      <PageHeader title={TEXT[kind].title} sub={list ? `Đã làm ${done}/${list.length} bài · ${sentences} câu` : TEXT[kind].sub} action={<SavedLink type={kind} />} />
      <LevelTabs levels={[1, 2]} value={level} onChange={(l) => setParams({ level: String(l) }, { replace: true })} />
      <p className="mb-3 px-1 text-sm font-light text-stone-500 dark:text-slate-400">{TEXT[kind].sub}. Mỗi bài xong được +5 điểm vào mục tiêu hôm nay.</p>
      {error ? (
        <p className="card p-4 text-sm">Không tải được bài. Hãy mở ứng dụng khi có mạng một lần.</p>
      ) : !list ? (
        <p className="card p-4 text-sm">Đang tải…</p>
      ) : (
        <ul className="card overflow-hidden">
          {list.map((d) => {
            const b = best?.get(d.id)
            const wrong = wrongLeft(latest?.get(d.id), b)
            const fixed = wrong === 0 && !!b && b.correct < b.total
            const whole = drillPlace(d.id, false, d.items.length, unfinished)
            const redo = wrong !== 0 ? drillPlace(d.id, true, d.items.length, unfinished) : undefined
            const path = `${DRILL_PATH[kind]}/${d.id}`
            return (
              <li key={d.id} className="border-b border-stone-100 last:border-0 dark:border-slate-800">
                <Link to={path} className="flex items-center gap-3 px-4 py-3 active:bg-white/60 dark:active:bg-white/5">
                  <span className="w-6 shrink-0 text-right text-sm text-stone-400">{d.order}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.topic}</span>
                    <span className="hanzi block truncate text-sm text-stone-500 dark:text-slate-400">
                      {d.title}<span className="ml-2 font-sans text-xs text-stone-400">· {d.items.length} câu</span>
                    </span>
                  </span>
                  {b && (
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${b.correct === b.total ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300' : 'bg-white/70 text-stone-600 dark:bg-white/10 dark:text-slate-300'}`}>
                      ✓ {b.correct}/{b.total}
                    </span>
                  )}
                  <BookmarkButton type={kind} itemId={d.id} on={saved.has(d.id)} />
                </Link>
                {(wrong !== 0 || fixed || whole) && (
                  <div className="flex flex-wrap gap-2 pb-3 pl-[52px] pr-4">
                    {whole && <Link to={`${path}?do=all`} className="btn-dark px-3.5 py-2 text-xs">Làm tiếp · câu {whole.pos + 1}/{whole.queue.length}</Link>}
                    {wrong !== 0 && <Link to={wrong === 'unknown' ? `${path}?do=pick` : `${path}?do=wrong`} className="rounded-full bg-rose-100 px-3.5 py-2 text-xs font-medium text-rose-700 active:opacity-80 dark:bg-rose-950 dark:text-rose-300">{wrong === 'unknown' ? 'Chọn câu sai để làm' : redo ? `Làm tiếp câu sai · ${redo.pos + 1}/${redo.queue.length}` : `Chỉ làm ${wrong} câu sai`}</Link>}
                    <Link to={`${path}?do=${whole ? 'restart' : 'all'}`} className="btn-soft px-3.5 py-2 text-xs">{whole ? 'Làm lại từ đầu' : 'Làm lại cả bài'}</Link>
                    {fixed && <span className="self-center text-xs font-light text-stone-500 dark:text-slate-400">Đã sửa hết câu sai</span>}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
