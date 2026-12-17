import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router-dom'
import ExampleList from '../components/ExampleList'
import { db } from '../db/db'

export default function GrammarDetail() {
  const { id = '' } = useParams()
  const g = useLiveQuery(() => db.grammar.get(id), [id])
  if (g === undefined) return null
  if (!g) return <p className="p-4">Không tìm thấy điểm ngữ pháp này.</p>
  return (
    <>
      <div className="pb-3 pt-4">
        <Link to="/grammar" className="text-sm text-red-600 dark:text-red-400">‹ Ngữ pháp</Link>
        <h1 className="mt-1 text-2xl font-bold">{g.title}</h1>
        {g.hsk && <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">HSK {g.hsk}</span>}
      </div>
      <div className="space-y-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Cấu trúc</p>
          <p className="mt-1 text-lg font-semibold">{g.pattern}</p>
          <p className="mt-3 text-sm leading-relaxed">{g.explanation}</p>
        </div>
        <div className="card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-400">Ví dụ</p>
          <ExampleList examples={g.examples} />
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Bài tập</p>
          <p className="mt-1 text-sm">
            {g.exercises.filter((e) => e.type === 'fill').length} câu điền vào chỗ trống ·{' '}
            {g.exercises.filter((e) => e.type === 'order').length} câu sắp xếp. Luyện tập sẽ có ở giai đoạn 5.
          </p>
        </div>
      </div>
    </>
  )
}
