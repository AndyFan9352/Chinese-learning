import type { HeatCell, Streak } from '../lib/stats'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

function weekday(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  return WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

function ddmm(day: string) {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`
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
            {s.todayDone ? 'Hôm nay đã tính vào chuỗi ✓' : `Còn ${left} thẻ nữa để giữ chuỗi hôm nay.`}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-stone-500 dark:text-slate-400">
        Mỗi tuần có 1 lượt đóng băng: nếu lỡ một ngày, chuỗi không bị mất (tự động dùng, không cộng dồn sang tuần sau).
      </p>
    </div>
  )
}

function cellClass(c: HeatCell, goal: number) {
  if (c.future) return 'bg-transparent'
  if (c.frozen) return 'bg-sky-300 dark:bg-sky-700'
  if (c.goalMet) return c.reviews >= goal * 2 ? 'bg-green-700 dark:bg-green-500' : 'bg-green-500 dark:bg-green-700'
  if (c.reviews > 0) return 'bg-green-200 dark:bg-green-950'
  return 'bg-stone-200 dark:bg-slate-800'
}

export function Heatmap({ cols, goal, today, studied }: { cols: HeatCell[][]; goal: number; today: string; studied: number }) {
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">Lịch học</span>
        <span className="text-xs text-stone-500 dark:text-slate-400">{studied} ngày đạt mục tiêu</span>
      </div>
      <div className="mt-3 flex gap-1.5">
        <div className="flex flex-col gap-[3px] pr-0.5 text-[9px] leading-[14px] text-stone-400">
          {['T2', '', 'T4', '', 'T6', '', 'CN'].map((l, i) => <span key={i} className="h-[14px]">{l}</span>)}
        </div>
        <div className="flex flex-1 justify-between">
          {cols.map((col) => (
            <div key={col[0].day} className="flex flex-col gap-[3px]">
              {col.map((c) => (
                <div
                  key={c.day}
                  title={`${ddmm(c.day)}: ${c.reviews} thẻ${c.frozen ? ' (đóng băng)' : ''}`}
                  className={`flex h-[14px] w-[14px] items-center justify-center rounded-[3px] text-[8px] ${cellClass(c, goal)} ${c.day === today ? 'ring-2 ring-red-500' : ''}`}
                >
                  {c.frozen ? '❄' : ''}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 dark:text-slate-400">
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-green-200 dark:bg-green-950" />Có học</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-green-500 dark:bg-green-700" />Đạt mục tiêu</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-green-700 dark:bg-green-500" />Gấp đôi</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-sky-300 dark:bg-sky-700" />Đóng băng</span>
      </div>
    </div>
  )
}

export function Forecast({ data }: { data: { day: string; count: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  const total = data.reduce((a, d) => a + d.count, 0)
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">Dự báo ôn tập</span>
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
              <span className={`mt-1 text-[9px] ${i === 0 ? 'font-semibold text-red-600 dark:text-red-400' : 'text-stone-400'}`}>
                {i === 0 ? 'Nay' : weekday(d.day)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
