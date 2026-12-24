import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import BackupReminder from '../components/BackupReminder'
import PageHeader from '../components/PageHeader'
import { BookmarkIcon } from '../components/BookmarkButton'
import { db } from '../db/db'
import { loadQueue } from '../db/review'
import { useSettings } from '../db/settings'
import { suggestedReading } from '../db/readings'
import { READING_POINTS, computeStreak } from '../lib/stats'
import { studyDay } from '../lib/studyDay'

function Stat({ value, sub, label }: { value: string | number; sub?: string; label: string }) {
  return (
    <div className="border-r border-white/70 pr-4 mr-4 last-of-type:border-0 dark:border-white/10">
      <div className="label">{label}</div>
      <div className="text-4xl font-light leading-tight tracking-tight">
        {value}
        {sub && <span className="text-lg text-stone-500 dark:text-slate-400">{sub}</span>}
      </div>
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 11 ? 'Chào buổi sáng 👋' : h < 14 ? 'Chào buổi trưa 👋' : h < 18 ? 'Chào buổi chiều 👋' : 'Chào buổi tối 👋'
}

export default function Today() {
  const settings = useSettings()
  const q = useLiveQuery(() => loadQueue(), [])
  const learned = useLiveQuery(() => db.cards.where('state').above(0).filter((c) => c.itemType === 'word').count(), [])
  const stats = useLiveQuery(() => db.dailyStats.toArray(), [])
  const today = studyDay(Date.now(), settings.dayStartHour)
  const streak = stats ? computeStreak(stats, today) : null
  const done = q?.doneToday ?? 0
  const goal = settings.dailyGoal
  const waiting = q ? q.fresh + q.learning + q.review : 0
  const wordCount = useLiveQuery(() => db.words.count(), [])
  const saved = useLiveQuery(() => db.bookmarks.filter((b) => b.on).count(), [])
  const reading = useLiveQuery(() => suggestedReading(), [])
  return (
    <>
      <PageHeader eyebrow={greeting()} title="Hôm nay" sub={`Ngày học bắt đầu lúc ${settings.dayStartHour}:00`} />
      <BackupReminder />

      <div className="card card-lilac overflow-hidden p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-2xl font-light">Mục tiêu hôm nay</p>
            <p className="mt-1 text-sm font-light text-stone-600 dark:text-slate-300">
              {done >= goal ? 'Đã đạt mục tiêu. Giỏi lắm! 🎉' : `Còn ${goal - done} điểm để giữ chuỗi ngày.`}
            </p>
          </div>
          <Link to="/progress" className="icon-btn shrink-0 text-base">🔥{streak?.current ?? 0}</Link>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/60 dark:bg-white/10">
          <div className="h-full rounded-full bg-stone-900 dark:bg-slate-100" style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
        </div>
        <div className="mt-4 flex items-end">
          <Stat value={`${done}`} sub={`/${goal}`} label="Đã làm" />
          <Stat value={q ? q.learning + q.review : '–'} label="Đến hạn" />
          <Stat value={q ? q.fresh : '–'} label="Mới" />
          <Link
            to="/review"
            aria-label="Bắt đầu ôn tập"
            className="ml-auto flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-stone-900 text-xl text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900"
          >
            ↗
          </Link>
        </div>
      </div>

      <Link
        to="/review"
        className={`mt-3 block py-4 text-center ${waiting ? 'btn-dark' : 'btn-soft text-stone-500 dark:text-slate-400'}`}
      >
        {waiting ? `Bắt đầu ôn tập · ${waiting} thẻ` : 'Đã xong bài hôm nay 🎉'}
      </Link>

      {reading && (
        <Link to={`/reading/${reading.reading.id}`} className="card card-blush mt-3 flex items-center gap-3 p-3 pr-5">
          <span className="hanzi flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/60 text-xl dark:bg-white/10">{reading.doneToday ? '✓' : '读'}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-light text-stone-600 dark:text-slate-300">
              Bài đọc hôm nay · HSK {reading.reading.hsk ?? '–'}{reading.doneToday ? ' · đã xong' : ` · +${READING_POINTS} điểm`}
            </span>
            <span className="hanzi block truncate font-normal">{reading.reading.title}</span>
            <span className="block truncate text-sm font-light text-stone-600 dark:text-slate-300">{reading.reading.topic}</span>
          </span>
          <span className="text-stone-500">›</span>
        </Link>
      )}

      <Link to="/vocab?status=learnt" className="card mt-3 flex items-center gap-3 p-3 pr-5">
        <span className="hanzi flex h-12 w-12 items-center justify-center rounded-full bg-white/60 text-xl dark:bg-white/10">词</span>
        <span className="min-w-0 flex-1">
          <span className="block font-normal">Đã học {learned ?? 0} / {wordCount ?? 0} từ</span>
          <span className="block text-sm font-light text-stone-600 dark:text-slate-300">Xem danh sách từ đã học</span>
        </span>
        <span className="text-stone-500">›</span>
      </Link>
      <Link to="/saved" className="card mt-3 flex items-center gap-3 p-3 pr-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/60 dark:bg-white/10"><BookmarkIcon on className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-normal">Đã lưu{saved ? ` · ${saved} mục` : ''}</span>
          <span className="block text-sm font-light text-stone-600 dark:text-slate-300">Từ và bài tập bạn đánh dấu</span>
        </span>
        <span className="text-stone-500">›</span>
      </Link>
      <Link to="/progress" className="card mt-3 flex items-center gap-3 p-3 pr-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/60 text-xl dark:bg-white/10">🔥</span>
        <span className="min-w-0 flex-1">
          <span className="block font-normal">Chuỗi {streak?.current ?? 0} ngày · kỷ lục {streak?.longest ?? 0}</span>
          <span className="block text-sm font-light text-stone-600 dark:text-slate-300">Xem lịch học và dự báo ôn tập</span>
        </span>
        <span className="text-stone-500">›</span>
      </Link>
    </>
  )
}
