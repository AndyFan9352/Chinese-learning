import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import { DRILL_PATH, loadDrills } from '../db/drills'
import { loadStories } from '../db/stories'
import type { DailyStat } from '../db/types'
import { addMonths, dayPoints, monthGrid, type DayCell } from '../lib/stats'

const WD = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function monthLabel(month: string) {
  const [y, m] = month.split('-')
  return `Tháng ${Number(m)}, ${y}`
}

function cellClass(c: DayCell) {
  if (c.future) return 'text-stone-400 dark:text-slate-600'
  if (c.goalMet) return 'bg-stone-900 text-white dark:bg-slate-100 dark:text-slate-900'
  if (c.frozen) return 'bg-sky-200/80 text-sky-900 dark:bg-sky-900/60 dark:text-sky-100'
  if (c.reviews > 0 || c.readings > 0) return 'bg-white/80 ring-1 ring-stone-300 dark:bg-white/10 dark:ring-slate-600'
  return 'text-stone-500 dark:text-slate-400'
}

export function MonthCalendar({ stats, today, frozenDays }: { stats: DailyStat[]; today: string; frozenDays: Set<string> }) {
  const [month, setMonth] = useState(today.slice(0, 7))
  const [picked, setPicked] = useState(today)
  const rows = monthGrid(stats, month, today, frozenDays)
  const days = rows.flat().filter((c): c is DayCell => !!c)
  const studied = days.filter((c) => c.goalMet).length
  const firstMonth = stats.length ? stats.reduce((m, s) => (s.day < m ? s.day : m), today).slice(0, 7) : today.slice(0, 7)
  const canPrev = month > firstMonth
  const canNext = month < today.slice(0, 7)
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <button type="button" className="icon-btn h-9 w-9 disabled:opacity-30" onClick={() => setMonth(addMonths(month, -1))} disabled={!canPrev} aria-label="Tháng trước">‹</button>
        <div className="text-center">
          <div className="font-medium">{monthLabel(month)}</div>
          <div className="text-xs font-light text-stone-500 dark:text-slate-400">{studied} ngày đạt mục tiêu</div>
        </div>
        <button type="button" className="icon-btn h-9 w-9 disabled:opacity-30" onClick={() => setMonth(addMonths(month, 1))} disabled={!canNext} aria-label="Tháng sau">›</button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-stone-400">
        {WD.map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {rows.flat().map((c, i) =>
          c ? (
            <button
              key={c.day}
              type="button"
              disabled={c.future}
              onClick={() => setPicked(c.day)}
              aria-label={`Ngày ${Number(c.day.slice(8))}`}
              className={`relative flex aspect-square items-center justify-center rounded-full text-sm font-light ${cellClass(c)} ${c.day === today ? 'outline-2 outline-offset-1 outline-[#d88aa0]' : ''} ${c.day === picked && c.day !== today ? 'outline-2 outline-offset-1 outline-stone-400' : ''}`}
            >
              {c.frozen && !c.goalMet ? '❄' : Number(c.day.slice(8))}
            </button>
          ) : (
            <span key={`pad${i}`} />
          ),
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500 dark:text-slate-400">
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-stone-900 dark:bg-slate-100" />Đạt mục tiêu</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-white ring-1 ring-stone-300 dark:bg-white/10" />Có học</span>
        <span className="flex items-center gap-1">❄ Đóng băng</span>
        <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full outline-2 outline-[#d88aa0]" />Hôm nay</span>
      </div>
      <DayDetail day={picked} stat={stats.find((s) => s.day === picked)} frozen={frozenDays.has(picked)} />
    </div>
  )
}

function dayTitle(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const wd = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${wd}, ${d}/${m}`
}

interface DayData {
  newWords: { id: string; hanzi: string }[]
  reviewedWords: { id: string; hanzi: string }[]
  grammar: { id: string; title: string; count: number }[]
  readings: { id: string; title: string; correct: number; total: number }[]
  drills: { id: string; path: string; label: string; title: string; correct: number; total: number }[]
  cards: number
}

async function loadDay(day: string): Promise<DayData> {
  const logs = await db.reviewLogs.where('day').equals(day).toArray()
  logs.sort((a, b) => a.reviewedAt - b.reviewedAt)
  const newIds = new Set<string>()
  const revIds = new Set<string>()
  const gram = new Map<string, number>()
  for (const l of logs) {
    const [type, ...rest] = l.cardId.split(':')
    const id = rest.join(':')
    if (type === 'word') (l.stateBefore === 0 ? newIds : revIds).add(id)
    else if (type === 'grammar') gram.set(id, (gram.get(id) ?? 0) + 1)
  }
  for (const id of newIds) revIds.delete(id)
  const words = await db.words.bulkGet([...newIds, ...revIds])
  const byId = new Map(words.filter((w) => !!w).map((w) => [w!.id, w!.hanzi]))
  const pick = (ids: Set<string>) => [...ids].filter((id) => byId.has(id)).map((id) => ({ id, hanzi: byId.get(id)! }))
  const gp = await db.grammar.bulkGet([...gram.keys()])
  const results = await db.readingResults.where('day').equals(day).toArray()
  const best = new Map<string, { correct: number; total: number }>()
  for (const r of results) {
    const b = best.get(r.readingId)
    if (!b || r.correct / Math.max(1, r.total) > b.correct / Math.max(1, b.total)) best.set(r.readingId, { correct: r.correct, total: r.total })
  }
  const rd = await db.readings.bulkGet([...best.keys()])
  const dr = await db.drillResults.where('day').equals(day).toArray()
  const bestDrill = new Map<string, (typeof dr)[number]>()
  for (const r of dr) {
    const b = bestDrill.get(r.drillId)
    if (!b || r.correct / Math.max(1, r.total) > b.correct / Math.max(1, b.total)) bestDrill.set(r.drillId, r)
  }
  const kinds = new Set([...bestDrill.values()].map((r) => r.kind))
  const lessons = new Map((await Promise.all([...kinds].map((k): Promise<{ id: string; topic: string }[]> => (k === 'story' ? loadStories() : loadDrills(k)).catch(() => [])))).flat().map((x) => [x.id, x]))
  return {
    newWords: pick(newIds),
    reviewedWords: pick(revIds),
    grammar: gp.filter((g) => !!g).map((g) => ({ id: g!.id, title: g!.title, count: gram.get(g!.id) ?? 0 })),
    readings: rd.filter((r) => !!r).map((r) => ({ id: r!.id, title: r!.title, ...best.get(r!.id)! })),
    drills: [...bestDrill.values()].map((r) => ({
      id: r.drillId,
      path: r.kind === 'story' ? '/story' : DRILL_PATH[r.kind],
      label: r.kind === 'listen' ? 'Nghe' : r.kind === 'story' ? 'Truyện' : 'Điền từ',
      title: lessons.get(r.drillId)?.topic ?? r.drillId,
      correct: r.correct,
      total: r.total,
    })),
    cards: logs.length,
  }
}

function WordChips({ words }: { words: { id: string; hanzi: string }[] }) {
  const shown = words.slice(0, 40)
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {shown.map((w) => (
        <Link key={w.id} to={`/word/${w.id}`} className="hanzi rounded-full bg-white/70 px-2.5 py-0.5 text-base ring-1 ring-stone-200 dark:bg-white/10 dark:ring-slate-700">{w.hanzi}</Link>
      ))}
      {words.length > shown.length && <span className="px-1 py-0.5 text-sm text-stone-500">+{words.length - shown.length}</span>}
    </div>
  )
}

function DayDetail({ day, stat, frozen }: { day: string; stat?: DailyStat; frozen: boolean }) {
  const data = useLiveQuery(() => loadDay(day), [day])
  const empty = data && !data.cards && !data.readings.length && !data.drills.length
  return (
    <div className="mt-4 rounded-3xl bg-white/50 p-4 dark:bg-white/5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{dayTitle(day)}</span>
        {stat?.goalMet ? (
          <span className="text-xs text-stone-600 dark:text-slate-300">✓ Đạt mục tiêu · {dayPoints(stat)} điểm</span>
        ) : frozen ? (
          <span className="text-xs text-sky-700 dark:text-sky-300">❄ Dùng đóng băng</span>
        ) : stat ? (
          <span className="text-xs text-stone-500 dark:text-slate-400">{dayPoints(stat)} điểm</span>
        ) : null}
      </div>
      {!data ? null : empty ? (
        <p className="mt-2 text-sm font-light text-stone-500 dark:text-slate-400">Chưa học gì trong ngày này.</p>
      ) : (
        <div className="mt-2 space-y-3 text-sm">
          <p className="font-light text-stone-600 dark:text-slate-300">
            {data.cards} thẻ đã ôn{data.readings.length ? ` · ${data.readings.length} bài đọc` : ''}{data.drills.length ? ` · ${data.drills.length} bài nghe/điền từ/truyện` : ''}
          </p>
          {data.newWords.length > 0 && (
            <div>
              <div className="label">Từ mới · {data.newWords.length}</div>
              <WordChips words={data.newWords} />
            </div>
          )}
          {data.reviewedWords.length > 0 && (
            <div>
              <div className="label">Từ đã ôn · {data.reviewedWords.length}</div>
              <WordChips words={data.reviewedWords} />
            </div>
          )}
          {data.grammar.length > 0 && (
            <div>
              <div className="label">Ngữ pháp · {data.grammar.length}</div>
              <ul className="mt-1 space-y-1">
                {data.grammar.map((g) => (
                  <li key={g.id}><Link to={`/grammar/${g.id}`} className="flex justify-between gap-2"><span className="truncate">{g.title}</span><span className="shrink-0 text-stone-500">{g.count} lần</span></Link></li>
                ))}
              </ul>
            </div>
          )}
          {data.readings.length > 0 && (
            <div>
              <div className="label">Bài đọc · {data.readings.length}</div>
              <ul className="mt-1 space-y-1">
                {data.readings.map((r) => (
                  <li key={r.id}><Link to={`/reading/${r.id}`} className="flex justify-between gap-2"><span className="hanzi truncate">{r.title}</span><span className="shrink-0 text-stone-500">{r.correct}/{r.total}</span></Link></li>
                ))}
              </ul>
            </div>
          )}
          {data.drills.length > 0 && (
            <div>
              <div className="label">Nghe, điền từ & truyện · {data.drills.length}</div>
              <ul className="mt-1 space-y-1">
                {data.drills.map((r) => (
                  <li key={r.id}><Link to={`${r.path}/${r.id}`} className="flex justify-between gap-2"><span className="truncate"><span className="text-stone-500">{r.label}:</span> {r.title}</span><span className="shrink-0 text-stone-500">{r.correct}/{r.total}</span></Link></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
