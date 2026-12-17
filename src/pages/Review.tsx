import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { ToneHanzi, TonePinyin } from '../components/Pinyin'
import SpeakButton, { NoVoiceNote } from '../components/SpeakButton'
import { db } from '../db/db'
import { answer, cardForWord, loadQueue, undoAnswer, type Undo } from '../db/review'
import { useSettings } from '../db/settings'
import type { SrsCard, Word } from '../db/types'
import { checkMeaning } from '../lib/answerCheck'
import { formatInterval, previewDue, type Grade } from '../lib/srs'
import { speak } from '../lib/tts'

type Q = Awaited<ReturnType<typeof loadQueue>>

const GRADES: { g: Grade; label: string; cls: string }[] = [
  { g: 1, label: 'Quên', cls: 'bg-rose-600 active:bg-rose-700' },
  { g: 2, label: 'Khó', cls: 'bg-amber-500 active:bg-amber-600' },
  { g: 3, label: 'Được', cls: 'bg-green-600 active:bg-green-700' },
  { g: 4, label: 'Dễ', cls: 'bg-sky-600 active:bg-sky-700' },
]

function Counts({ q }: { q: Q }) {
  return (
    <div className="flex justify-center gap-4 text-sm font-semibold">
      <span className="text-sky-600 dark:text-sky-400" title="Từ mới">{q.fresh} mới</span>
      <span className="text-rose-600 dark:text-rose-400" title="Đang học">{q.learning} đang học</span>
      <span className="text-green-600 dark:text-green-400" title="Ôn tập">{q.review} ôn</span>
    </div>
  )
}

function time(ts: number) {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function Review() {
  const settings = useSettings()
  const [q, setQ] = useState<Q | null>(null)
  const [started, setStarted] = useState(false)
  const [card, setCard] = useState<SrsCard | null>(null)
  const [word, setWord] = useState<Word | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [typed, setTyped] = useState('')
  const [undo, setUndo] = useState<{ u: Undo; cardId: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const shownAt = useRef(Date.now())
  const lastId = useRef<string | null>(null)
  const wordCount = useLiveQuery(() => db.words.count(), [])

  const next = useCallback(async (say = false) => {
    const fresh = await loadQueue()
    setQ(fresh)
    // Avoid showing the same card twice in a row when something else is waiting.
    let item = fresh.items[0]
    if (item && fresh.items.length > 1) {
      const id = item.kind === 'card' ? item.card.id : `word:${item.itemId}`
      if (id === lastId.current) item = fresh.items[1]
    }
    if (!item) { setCard(null); setWord(null); return }
    const c = item.kind === 'card' ? item.card : cardForWord(item.itemId)
    const w = (await db.words.get(c.itemId)) ?? null
    lastId.current = c.id
    setCard(c)
    setWord(w)
    setRevealed(false)
    setTyped('')
    shownAt.current = Date.now()
    if (say && w) speak(w.hanzi)
  }, [])

  useEffect(() => { next() }, [next, wordCount])

  async function rate(g: Grade) {
    if (!card || busy) return
    setBusy(true)
    try {
      const u = await answer(card, g, Date.now() - shownAt.current)
      setUndo({ u, cardId: card.id })
      await next(true)
    } finally { setBusy(false) }
  }

  async function doUndo() {
    if (!undo) return
    await undoAnswer(undo.u, undo.cardId)
    setUndo(null)
    lastId.current = null
    const c = await db.cards.get(undo.cardId)
    const fresh = await loadQueue()
    setQ(fresh)
    const restored = c ?? (fresh.items[0]?.kind === 'new' ? cardForWord(fresh.items[0].itemId) : null)
    if (restored) {
      setCard(restored)
      setWord((await db.words.get(restored.itemId)) ?? null)
      setRevealed(false)
      setTyped('')
      lastId.current = restored.id
    }
  }

  if (!q) return null
  const total = q.fresh + q.learning + q.review

  if (!started || !card || !word) {
    return (
      <>
        <PageHeader title="Ôn tập" sub="Lặp lại ngắt quãng (FSRS)" />
        <div className="card p-5 text-center">
          {total > 0 && card ? (
            <>
              <p className="text-4xl font-bold">{total}</p>
              <p className="text-sm text-stone-500 dark:text-slate-400">thẻ cần học bây giờ</p>
              <div className="mt-3"><Counts q={q} /></div>
              <button
                className="mt-5 w-full rounded-xl bg-red-600 py-3 font-semibold text-white active:bg-red-700"
                onClick={() => { setStarted(true); if (word) speak(word.hanzi) }}
              >
                {started ? 'Tiếp tục' : 'Bắt đầu'}
              </button>
            </>
          ) : (
            <>
              <p className="text-4xl">🎉</p>
              <p className="mt-2 font-semibold">Xong bài hôm nay!</p>
              <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
                Hôm nay: {q.doneToday} lượt · {q.newDone} từ mới · {q.reviewsDone} lượt ôn
              </p>
              {q.nextLearningAt && (
                <p className="mt-2 text-sm">Còn thẻ đang học sẽ đến hạn lúc <b>{time(q.nextLearningAt)}</b>.</p>
              )}
              {q.newDone >= settings.newPerDay && (
                <p className="mt-2 text-xs text-stone-500 dark:text-slate-400">
                  Đã đủ {settings.newPerDay} từ mới hôm nay. Có thể đổi giới hạn trong <Link to="/settings" className="underline">Cài đặt</Link>.
                </p>
              )}
              {undo && <button className="mt-3 text-sm text-red-600 underline dark:text-red-400" onClick={doUndo}>↶ Hoàn tác lượt vừa rồi</button>}
            </>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-stone-500 dark:text-slate-400">
          Giới hạn: {settings.newPerDay} từ mới · {settings.reviewsPerDay} lượt ôn mỗi ngày (ngày mới bắt đầu lúc {settings.dayStartHour}:00)
        </p>
      </>
    )
  }

  const due = previewDue(card)
  const now = Date.now()
  const typedOk = typed ? checkMeaning(typed, word.meaningVi || word.meaningEn || '') : null
  const isNew = card.state === 0

  return (
    <div className="flex min-h-full flex-col pb-4">
      <div className="flex items-center justify-between pb-2 pt-4 text-sm">
        <button className="text-stone-500 dark:text-slate-400" onClick={() => setStarted(false)}>✕ Dừng</button>
        <Counts q={q} />
        <button className="text-stone-500 disabled:opacity-30 dark:text-slate-400" disabled={!undo} onClick={doUndo} aria-label="Hoàn tác">↶</button>
      </div>
      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
        <div className="h-full bg-red-600 transition-all" style={{ width: `${Math.min(100, (q.doneToday / Math.max(1, q.goal)) * 100)}%` }} />
      </div>

      <div className="card flex flex-1 flex-col items-center p-6 text-center">
        {isNew && <span className="mb-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">Từ mới</span>}
        <ToneHanzi hanzi={word.hanzi} pinyin={word.pinyin} className="text-7xl leading-tight" />
        <TonePinyin pinyin={word.pinyin} className="mt-2 text-2xl" />
        <div className="mt-3"><SpeakButton text={word.hanzi} size="lg" /></div>
        <div className="mt-2 w-full"><NoVoiceNote /></div>

        {settings.typingAnswer && !revealed && (
          <form className="mt-5 w-full" onSubmit={(e) => { e.preventDefault(); setRevealed(true) }}>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Gõ nghĩa tiếng Việt (tuỳ chọn)…"
              className="w-full rounded-xl bg-stone-100 px-4 py-3 text-center text-base outline-none dark:bg-slate-800"
              autoComplete="off"
            />
          </form>
        )}

        {revealed && (
          <div className="mt-5 w-full border-t border-stone-100 pt-4 dark:border-slate-800">
            {typedOk !== null && (
              <p className={`mb-2 text-sm font-semibold ${typedOk ? 'text-green-600' : 'text-rose-600'}`}>
                {typedOk ? '✓ Đúng' : `✗ Bạn gõ: “${typed}”`}
              </p>
            )}
            <p className="text-xl">{word.meaningVi || word.meaningEn}</p>
            {word.meaningVi && word.meaningEn && <p className="mt-1 text-sm italic text-stone-500 dark:text-slate-400">{word.meaningEn}</p>}
            {word.examples[0] && (
              <div className="mt-4 rounded-xl bg-stone-50 p-3 text-left dark:bg-slate-800/60">
                <p className="hanzi text-lg">{word.examples[0].zh}</p>
                <p className="text-sm text-stone-500 dark:text-slate-400">{word.examples[0].pinyin}</p>
                <p className="text-sm">{word.examples[0].vi ?? word.examples[0].en}</p>
              </div>
            )}
            <Link to={`/word/${word.id}`} className="mt-3 inline-block text-sm text-red-600 underline dark:text-red-400">Xem chi tiết từ</Link>
          </div>
        )}
      </div>

      <div className="mt-3">
        {!revealed ? (
          <button className="w-full rounded-xl bg-stone-900 py-4 font-semibold text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900" onClick={() => setRevealed(true)}>
            Hiện đáp án
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {GRADES.map(({ g, label, cls }) => (
              <button key={g} disabled={busy} onClick={() => rate(g)} className={`rounded-xl py-3 text-white disabled:opacity-50 ${cls}`}>
                <span className="block font-semibold">{label}</span>
                <span className="block text-xs opacity-90">{formatInterval(due[g] - now)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
