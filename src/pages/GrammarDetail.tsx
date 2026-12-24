import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SavedToggle } from '../components/BookmarkButton'
import ExampleList from '../components/ExampleList'
import ExerciseView from '../components/ExerciseView'
import MemoryBadge from '../components/MemoryBadge'
import { db } from '../db/db'
import { addToStudy } from '../db/review'
import { setSuspended } from '../db/edit'
import SuspendToggle from '../components/SuspendToggle'
import type { GrammarPoint } from '../db/types'

/** Free practice of every exercise of one point. Does not change the review schedule. */
function Practice({ g }: { g: GrammarPoint }) {
  const [i, setI] = useState<number | null>(null)
  const [round, setRound] = useState(0)
  const [checked, setChecked] = useState(false)
  const [score, setScore] = useState(0)
  const n = g.exercises.length
  if (!n) return <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">Chưa có bài tập cho điểm này.</p>
  if (i === null) {
    return (
      <>
        <p className="mt-1 text-sm">
          {g.exercises.filter((e) => e.type === 'fill').length} câu điền vào chỗ trống · {g.exercises.filter((e) => e.type === 'order').length} câu sắp xếp.
          Luyện tự do không ảnh hưởng lịch ôn.
        </p>
        <button className="mt-3 w-full btn-dark py-3.5" onClick={() => { setI(0); setScore(0); setChecked(false) }}>
          Luyện tập
        </button>
      </>
    )
  }
  if (i >= n) {
    return (
      <div className="mt-2 text-center">
        <p className="text-lg font-medium">Đúng {score}/{n} câu</p>
        <button className="mt-3 w-full btn-soft py-3.5 text-sm" onClick={() => { setRound(round + 1); setI(0); setScore(0); setChecked(false) }}>
          Luyện lại
        </button>
      </div>
    )
  }
  return (
    <div className="mt-2">
      <p className="mb-2 text-xs text-stone-400">Câu {i + 1}/{n}</p>
      <ExerciseView
        key={`${i}-${round}`}
        exercise={g.exercises[i]}
        seed={`${g.exercises[i].id}-${round}`}
        onChecked={(ok) => { setChecked(true); if (ok) setScore((s) => s + 1) }}
      />
      {checked && (
        <button className="mt-3 w-full btn-dark py-3.5" onClick={() => { setI(i + 1); setChecked(false) }}>
          {i + 1 < n ? 'Câu tiếp' : 'Xem kết quả'}
        </button>
      )}
    </div>
  )
}

export default function GrammarDetail() {
  const { id = '' } = useParams()
  const g = useLiveQuery(() => db.grammar.get(id), [id])
  const card = useLiveQuery(() => db.cards.get(`grammar:${id}`), [id])
  if (g === undefined) return null
  if (!g) return <p className="p-4">Không tìm thấy điểm ngữ pháp này.</p>
  return (
    <>
      <div className="pb-3 pt-4">
        <div className="flex items-center justify-between">
          <Link to="/grammar" className="text-sm text-red-600 dark:text-red-400">‹ Ngữ pháp</Link>
          <span className="flex items-center gap-2">
            <SavedToggle type="grammar" itemId={g.id} />
            <Link to={`/grammar/${g.id}/edit`} className="btn-soft px-4 py-2 text-sm">✎ Sửa</Link>
          </span>
        </div>
        <h1 className="mt-1 text-[34px] font-light leading-tight tracking-tight">{g.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {g.hsk && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">HSK {g.hsk}</span>}
          <MemoryBadge card={card} />
          {card === undefined && g.exercises.length > 0 && (
            <button onClick={() => addToStudy('grammar', g.id)} className="rounded-full bg-stone-900 px-3 py-1 text-xs font-medium text-white dark:bg-slate-100 dark:text-slate-900">
              + Học điểm này trước
            </button>
          )}
          {card?.state === 0 && <span className="text-xs text-sky-600 dark:text-sky-400">Sẽ học trong lượt ngữ pháp mới tới</span>}
        </div>
      </div>
      <div className="space-y-3">
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-400">Cấu trúc</p>
          <p className="mt-1 text-lg font-medium">{g.pattern}</p>
          <p className="mt-3 text-sm leading-relaxed">{g.explanation}</p>
        </div>
        <div className="card p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">Ví dụ</p>
          <ExampleList examples={g.examples} />
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-400">Bài tập</p>
          <Practice g={g} />
        </div>
        {g.exercises.length > 0 && <SuspendToggle suspended={!!card?.suspended} onChange={(v) => setSuspended('grammar', g.id, v)} what="điểm này" />}
      </div>
    </>
  )
}
