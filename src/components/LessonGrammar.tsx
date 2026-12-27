import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import type { Drill, GrammarPoint } from '../db/types'
import { grammarStatus, lessonGrammar, type GrammarStatus } from '../lib/grammarStatus'
import { grammarIn } from '../lib/sentenceGrammar'

export const STATUS: Record<GrammarStatus, { label: string; color: string; dot: string; note: string }> = {
  known: { label: 'Đã nhớ', color: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300', dot: 'bg-green-400', note: 'Nhớ tốt hoặc thuộc lòng' },
  learning: { label: 'Đang ghi nhớ', color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300', dot: 'bg-amber-400', note: 'Đã học, vẫn đang ôn' },
  new: { label: 'Chưa học', color: 'bg-stone-200 text-stone-600 dark:bg-slate-800 dark:text-slate-300', dot: 'bg-stone-400', note: 'Chạm để xem và học điểm này' },
}
const ORDER: GrammarStatus[] = ['new', 'learning', 'known']

type Noted = { g: GrammarPoint; status: GrammarStatus }

/** The points with their status, which follows the review schedule live. */
export function useNoted(ids: string[]): Noted[] | undefined {
  const key = ids.join()
  return useLiveQuery(async () => {
    const list = key ? key.split(',') : []
    const [points, cards] = await Promise.all([db.grammar.bulkGet(list), db.cards.bulkGet(list.map((id) => `grammar:${id}`))])
    return points.flatMap((g, i) => (g ? [{ g, status: grammarStatus(cards[i]) }] : []))
  }, [key])
}

/** Grammar of one sentence, shown once it has been answered. */
export function SentenceGrammar({ zh }: { zh: string }) {
  const noted = useNoted(useMemo(() => grammarIn(zh), [zh]))
  if (!noted?.length) return null
  return (
    <div className="mt-3 space-y-1.5 border-t border-white/80 pt-3 dark:border-white/10">
      <p className="text-xs text-stone-500 dark:text-slate-400">Ngữ pháp trong câu</p>
      {noted.map(({ g, status }) => (
        <Link key={g.id} to={`/grammar/${g.id}`} className="flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2 active:bg-white dark:bg-white/5">
          <span className="min-w-0 flex-1 truncate text-sm">{g.title}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${STATUS[status].color}`}>{STATUS[status].label}</span>
          <span className="text-stone-300">›</span>
        </Link>
      ))}
    </div>
  )
}

/** One line under the exercise: how many points of the lesson are in each group. */
export function GrammarSummary({ d, onOpen }: { d: Drill; onOpen: () => void }) {
  const noted = useNoted(useMemo(() => [...lessonGrammar(d).keys()], [d]))
  if (!noted?.length) return null
  return (
    <button type="button" onClick={onOpen} className="card mt-3 flex w-full items-center gap-3 px-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-sm">Ngữ pháp trong bài · {noted.length} điểm</span>
        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs font-light text-stone-600 dark:text-slate-300">
          {[...ORDER].reverse().map((s) => (
            <span key={s} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${STATUS[s].dot}`} />{noted.filter((n) => n.status === s).length} {STATUS[s].label.toLowerCase()}</span>
          ))}
        </span>
      </span>
      <span className="text-stone-300">›</span>
    </button>
  )
}

/** The "Ngữ pháp" tab: every point used in the lesson, grouped by how well it is remembered. */
export default function LessonGrammar({ d }: { d: Drill }) {
  const found = useMemo(() => lessonGrammar(d), [d])
  const noted = useNoted(useMemo(() => [...found.keys()], [found]))
  if (!noted) return null
  if (!noted.length) return <p className="card p-4 text-sm font-light">Bài này chưa có điểm ngữ pháp nào được ghi chú.</p>
  return (
    <div className="space-y-3">
      {ORDER.map((s) => {
        const rows = noted.filter((n) => n.status === s)
        return rows.length > 0 && (
          <section key={s} className="card p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[s].color}`}>{STATUS[s].label} · {rows.length}</span>
              <span className="text-xs font-light text-stone-500 dark:text-slate-400">{STATUS[s].note}</span>
            </div>
            <div className="space-y-2">
              {rows.map(({ g }) => (
                <Link key={g.id} to={`/grammar/${g.id}`} className="flex items-center gap-2 rounded-2xl bg-white/60 px-3 py-2.5 active:bg-white dark:bg-white/5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{g.title}</span>
                    <span className="hanzi block truncate text-xs text-stone-500 dark:text-slate-400">{g.pattern}</span>
                  </span>
                  <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">{found.get(g.id)!.length} câu</span>
                  <span className="text-stone-300">›</span>
                </Link>
              ))}
            </div>
          </section>
        )
      })}
      <p className="px-2 text-[11px] font-light text-stone-500 dark:text-slate-400">Nhãn tự đổi theo kết quả ôn ngữ pháp của bạn.</p>
    </div>
  )
}
