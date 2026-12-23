import { Link } from 'react-router-dom'
import { DRILL_NAME, DRILL_PATH } from '../db/drills'
import type { Drill, DrillResult } from '../db/types'
import type { Mark } from '../lib/dictation'
import { READING_POINTS } from '../lib/stats'
import Button from './Button'


/** Back link, title and progress bar of a running lesson. */
export function DrillHeader({ d, index, correct }: { d: Drill; index: number; correct: number }) {
  const n = d.items.length
  return (
    <>
      <div className="pt-4">
        <Link to={DRILL_PATH[d.kind]} className="text-sm text-stone-500 dark:text-slate-400">‹ {DRILL_NAME[d.kind]}</Link>
      </div>
      <header className="pb-4 pt-5">
        <p className="label">HSK {d.hsk} · Bài {d.order}</p>
        <h1 className="mt-1 text-[32px] font-light leading-tight tracking-tight">{d.topic}</h1>
        <p className="hanzi mt-1 text-xl text-stone-600 dark:text-slate-300">{d.title}</p>
      </header>
      <div className="mb-3 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
          <div className="h-full rounded-full bg-stone-900 transition-all dark:bg-slate-100" style={{ width: `${(Math.min(index, n) / n) * 100}%` }} />
        </div>
        <span className="shrink-0 text-xs text-stone-500 dark:text-slate-400">Câu {Math.min(index + 1, n)}/{n} · đúng {correct}</span>
      </div>
    </>
  )
}

/** Characters coloured right (green) or wrong (rose). */
export function Marks({ marks, className = '' }: { marks: Mark[]; className?: string }) {
  return (
    <span className={`hanzi ${className}`}>
      {marks.map((m, i) => (
        <span key={i} className={m.ok ? 'text-green-700 dark:text-green-400' : 'rounded bg-rose-200/80 text-rose-700 dark:bg-rose-900/60 dark:text-rose-200'}>{m.ch}</span>
      ))}
    </span>
  )
}

export function SpeedButtons({ onPlay, onSlow }: { onPlay: () => void; onSlow: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onPlay} aria-label="Nghe" className="flex h-14 w-14 items-center justify-center rounded-full bg-stone-900 text-xl text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900">🔊</button>
      <button type="button" onClick={onSlow} className="btn-soft px-4 py-2 text-sm">🐢 Chậm</button>
    </div>
  )
}

/** End of a lesson: score, the sentences missed, redo and next lesson. */
export function DrillDone({ d, result, counted, missed, next, onRedo }: {
  d: Drill
  result: DrillResult
  counted: boolean
  missed: { label: string; vi: string }[]
  next?: Drill
  onRedo: () => void
}) {
  const perfect = result.correct === result.total
  return (
    <div className="space-y-3">
      <div className={`card p-5 text-center ${perfect ? 'card-lilac' : ''}`}>
        <p className="text-5xl font-light">{result.correct}/{result.total}</p>
        <p className="mt-2 font-light">{perfect ? 'Xuất sắc! Đúng hết rồi 🎉' : result.correct / result.total >= 0.7 ? 'Tốt lắm! Xem lại vài câu bên dưới nhé.' : 'Cố lên! Làm lại để nhớ hơn nhé.'}</p>
        {counted && <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">+{READING_POINTS} vào mục tiêu hôm nay</p>}
      </div>
      {missed.length > 0 && (
        <div className="card p-4">
          <p className="label mb-2">Câu cần xem lại · {missed.length}</p>
          <ul className="space-y-2">
            {missed.map((m, i) => (
              <li key={i}>
                <span className="hanzi block text-lg">{m.label}</span>
                <span className="block text-sm font-light text-stone-500 dark:text-slate-400">{m.vi}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <Button onClick={onRedo}>Làm lại</Button>
      {next ? (
        <Link to={`${DRILL_PATH[d.kind]}/${next.id}`} className="btn-dark block py-3.5 text-center">Bài tiếp theo: {next.topic} →</Link>
      ) : (
        <Link to={DRILL_PATH[d.kind]} className="btn-dark block py-3.5 text-center">Về danh sách bài</Link>
      )}
    </div>
  )
}
