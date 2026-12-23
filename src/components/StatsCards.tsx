import type { Streak } from '../lib/stats'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

function weekday(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

export function StreakCard({ s, goal, done }: { s: Streak; goal: number; done: number }) {
  const left = Math.max(0, goal - done)
  return (
    <div className="card p-4">
      <div className="flex items-center gap-4">
        <div className="text-center">
          <div className={`text-5xl font-light ${s.todayDone ? 'text-orange-500' : 'text-stone-400 dark:text-slate-500'}`}>🔥 {s.current}</div>
          <div className="text-xs text-stone-500 dark:text-slate-400">ngày liên tiếp</div>
        </div>
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <p>Kỷ lục: <b>{s.longest}</b> ngày</p>
          <p>
            Đóng băng: {s.freezeLeft ? <b className="text-sky-600 dark:text-sky-400">❄ còn 1</b> : <span className="text-stone-500 dark:text-slate-400">đã dùng tuần này</span>}
          </p>
          <p className="text-xs text-stone-500 dark:text-slate-400">
            {s.todayDone ? 'Hôm nay đã tính vào chuỗi ✓' : `Còn ${left} điểm nữa để giữ chuỗi hôm nay (1 thẻ = 1 điểm, 1 bài đọc, nghe hoặc điền từ = 5 điểm).`}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-stone-500 dark:text-slate-400">
        Mỗi tuần có 1 lượt đóng băng: nếu lỡ một ngày, chuỗi không bị mất (tự động dùng, không cộng dồn sang tuần sau).
      </p>
    </div>
  )
}

export function Forecast({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const total = data.reduce((a, d) => a + d.count, 0)
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-medium">Dự báo ôn tập</span>
        <span className="text-xs text-stone-500 dark:text-slate-400">{total} thẻ trong {data.length} ngày tới</span>
      </div>
      {total === 0 ? (
        <p className="mt-3 text-sm text-stone-500 dark:text-slate-400">Chưa có thẻ nào để ôn. Học vài từ mới trước nhé.</p>
      ) : (
        <div className="mt-3 flex h-32 items-end gap-1">
          {data.map((d, i) => (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end">
              <span className="text-[10px] text-stone-500 dark:text-slate-400">{d.count || ''}</span>
              <div
                className={`w-full rounded-full ${i === 0 ? 'bg-[#e2a3b6] dark:bg-[#b7768a]' : 'bg-stone-800 dark:bg-slate-300'}`}
                style={{ height: `${(d.count / max) * 80}%`, minHeight: d.count ? 2 : 0 }}
              />
              <span className={`mt-1 text-[9px] ${i === 0 ? 'font-medium text-red-600 dark:text-red-400' : 'text-stone-400'}`}>
                {i === 0 ? 'Nay' : weekday(d.day)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
