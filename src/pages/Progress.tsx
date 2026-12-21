import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { MonthCalendar } from '../components/MonthCalendar'
import PageHeader from '../components/PageHeader'
import { Forecast, StreakCard } from '../components/StatsCards'
import { db } from '../db/db'
import { useSettings } from '../db/settings'
import { computeStreak, dayPoints, forecast } from '../lib/stats'
import { studyDay } from '../lib/studyDay'

function Tile({ to, value, label }: { to: string; value: number | string; label: string }) {
  return (
    <Link to={to} className="card flex-1 p-3 text-center">
      <div className="text-3xl font-light leading-tight">{value}</div>
      <div className="text-xs font-light text-stone-500 dark:text-slate-400">{label}</div>
    </Link>
  )
}

/** Streak, month calendar with day details, totals and the review forecast. */
export default function Progress() {
  const settings = useSettings()
  const stats = useLiveQuery(() => db.dailyStats.toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const readingsDone = useLiveQuery(async () => new Set((await db.readingResults.toArray()).map((r) => r.readingId)).size, [])
  const today = studyDay(Date.now(), settings.dayStartHour)
  const streak = stats ? computeStreak(stats, today) : null
  const todayStat = stats?.find((s) => s.day === today)
  const words = cards?.filter((c) => c.itemType === 'word' && c.state > 0).length
  const grammar = cards?.filter((c) => c.itemType === 'grammar' && c.state > 0).length
  return (
    <>
      <PageHeader title="Tiến độ" sub="Chuỗi ngày, lịch học và dự báo ôn tập" />
      <div className="space-y-3">
        <div className="flex gap-2.5">
          <Tile to="/vocab?status=learnt" value={words ?? '–'} label="từ đã học" />
          <Tile to="/grammar" value={grammar ?? '–'} label="ngữ pháp" />
          <Tile to="/reading" value={readingsDone ?? '–'} label="bài đọc" />
        </div>
        {streak && stats && (
          <>
            <StreakCard s={streak} goal={settings.dailyGoal} done={todayStat ? dayPoints(todayStat) : 0} />
            <MonthCalendar stats={stats} today={today} frozenDays={streak.frozenDays} />
          </>
        )}
        {cards && <Forecast data={forecast(cards, Date.now(), settings.dayStartHour, 14)} />}
      </div>
    </>
  )
}
