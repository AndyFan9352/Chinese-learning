import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import BackupReminder from '../components/BackupReminder'
import PageHeader from '../components/PageHeader'
import { db } from '../db/db'
import { loadQueue } from '../db/review'
import { useSettings } from '../db/settings'
import { Forecast, Heatmap, StreakCard } from '../components/StatsCards'
import { computeStreak, forecast, heatmap } from '../lib/stats'
import { studyDay } from '../lib/studyDay'

const HEAT_WEEKS = 18

function Stat({ value, label, tone = '' }: { value: string | number; label: string; tone?: string }) {
  return (
    <div className="card flex-1 p-3 text-center">
      <div className={`text-2xl font-bold ${tone}`}>{value}</div>
      <div className="text-xs text-stone-500 dark:text-slate-400">{label}</div>
    </div>
  )
}

export default function Today() {
  const settings = useSettings()
  const q = useLiveQuery(() => loadQueue(), [])
  const learned = useLiveQuery(() => db.cards.where('state').above(0).filter((c) => c.itemType === 'word').count(), [])
  const stats = useLiveQuery(() => db.dailyStats.toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const today = studyDay(Date.now(), settings.dayStartHour)
  const streak = stats ? computeStreak(stats, today) : null
  const done = q?.doneToday ?? 0
  const goal = settings.dailyGoal
  const waiting = q ? q.fresh + q.learning + q.review : 0
  return (
    <>
      <PageHeader title="Hôm nay" sub={`Ngày học bắt đầu lúc ${settings.dayStartHour}:00 sáng`} />
      <BackupReminder />

      <div className="flex gap-3">
        <Stat value={`🔥 ${streak?.current ?? 0}`} label="Chuỗi ngày" tone={streak?.todayDone ? 'text-orange-500' : ''} />
        <Stat value={q ? q.learning + q.review : '–'} label="Đến hạn ôn" tone="text-green-600 dark:text-green-400" />
        <Stat value={q ? q.fresh : '–'} label="Từ mới" tone="text-sky-600 dark:text-sky-400" />
      </div>

      <div className="card mt-3 p-4">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Mục tiêu hôm nay</span>
          <span className="text-sm text-stone-500 dark:text-slate-400">{done}/{goal} thẻ {done >= goal && '✓'}</span>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
          <div className={`h-full rounded-full ${done >= goal ? 'bg-green-600' : 'bg-red-600'}`} style={{ width: `${Math.min(100, (done / goal) * 100)}%` }} />
        </div>
        <Link
          to="/review"
          className={`mt-4 block rounded-xl py-3 text-center font-semibold ${waiting ? 'bg-red-600 text-white active:bg-red-700' : 'bg-stone-100 text-stone-500 dark:bg-slate-800 dark:text-slate-400'}`}
        >
          {waiting ? `Bắt đầu ôn tập (${waiting} thẻ)` : 'Đã xong bài hôm nay 🎉'}
        </Link>
      </div>

      <div className="card mt-3 flex items-center justify-between p-4 text-sm">
        <span>Đã học <b>{learned ?? 0}</b> / {useLiveQuery(() => db.words.count(), []) ?? 0} từ</span>
        <Link to="/vocab" className="text-red-600 underline dark:text-red-400">Xem từ vựng</Link>
      </div>
      {streak && stats && (
        <div className="mt-3 space-y-3">
          <StreakCard s={streak} goal={goal} done={done} />
          <Heatmap
            cols={heatmap(stats, today, HEAT_WEEKS, streak.frozenDays)}
            goal={goal}
            today={today}
            studied={stats.filter((s) => s.goalMet).length}
          />
          {cards && <Forecast data={forecast(cards, Date.now(), settings.dayStartHour, 14)} />}
        </div>
      )}
    </>
  )
}
