import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../components/Button'
import { DrillDone, DrillHeader } from '../components/Drill'
import { NoVoiceNote } from '../components/SpeakButton'
import { db } from '../db/db'
import { finishDrill } from '../db/drills'
import type { ClozeItem, DrillResult } from '../db/types'
import { sameWord } from '../lib/dictation'
import { speak } from '../lib/tts'
import { useDrill } from './useDrill'

type Phase = 'typing' | 'wrong' | 'right' | 'shown'

const full = (it: ClozeItem) => it.before + it.answer + it.after

/** Fill in the blank: tap the sentence to hear all of it, type the missing word. */
export default function ClozeRun() {
  const { id = '' } = useParams()
  const { drill: d, next, missing } = useDrill('cloze', id)
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [phase, setPhase] = useState<Phase>('typing')
  const [hint, setHint] = useState(false)
  const [tries, setTries] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [done, setDone] = useState<{ res: DrillResult; counted: boolean } | null>(null)
  const input = useRef<HTMLInputElement>(null)


  if (missing) return <p className="p-4">Không tìm thấy bài này.</p>
  if (!d) return null
  const item = d.items[i] as ClozeItem
  const correct = results.filter(Boolean).length

  function submit() {
    if (!typed.trim()) return
    setTries(tries + 1)
    setPhase(sameWord(item.answer, typed) ? 'right' : 'wrong')
  }

  async function advance(ok: boolean) {
    const all = [...results, ok]
    setResults(all)
    if (i + 1 < d!.items.length) {
      setI(i + 1); setTyped(''); setPhase('typing'); setHint(false); setTries(0)
      setTimeout(() => input.current?.focus(), 50)
      return
    }
    const before = await db.drillResults.where('drillId').equals(d!.id).toArray()
    const res = await finishDrill(d!, all.filter(Boolean).length)
    setDone({ res, counted: !before.some((b) => b.day === res.day) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function redo() { setI(0); setTyped(''); setPhase('typing'); setHint(false); setTries(0); setResults([]); setDone(null) }

  if (done) {
    const items = d.items as ClozeItem[]
    return (
      <>
        <DrillHeader d={d} index={d.items.length} correct={done.res.correct} />
        <DrillDone d={d} result={done.res} counted={done.counted} next={next} onRedo={redo}
          missed={items.filter((_, k) => !results[k]).map((it) => ({ label: full(it), vi: it.vi }))} />
      </>
    )
  }

  const finished = phase === 'right' || phase === 'shown'
  const width = `${Math.max(2, item.answer.length) * 1.1 + 1.2}em`
  const boxCls = phase === 'right' ? 'bg-green-100 text-green-800 ring-green-400 dark:bg-green-950 dark:text-green-200'
    : phase === 'shown' ? 'bg-white text-rose-700 ring-rose-300 dark:bg-white/10 dark:text-rose-300'
    : phase === 'wrong' ? 'bg-rose-50 ring-rose-300 dark:bg-rose-950/40'
    : 'bg-white ring-stone-300 focus:ring-stone-500 dark:bg-white/10 dark:ring-slate-600'
  return (
    <>
      <DrillHeader d={d} index={i} correct={correct} />
      <div className="card space-y-4 p-4">
        <p className="text-sm font-light text-stone-500 dark:text-slate-400">Chạm vào câu để nghe cả câu, rồi gõ từ còn thiếu.</p>
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => { if (e.target !== input.current) speak(full(item)) }}
          onKeyDown={(e) => { if (e.key === ' ' && e.target !== input.current) { e.preventDefault(); speak(full(item)) } }}
          className="hanzi cursor-pointer rounded-2xl bg-white/50 p-4 text-2xl leading-[2.4] active:bg-white/80 dark:bg-white/5"
        >
          <span className="mr-1 align-middle text-base">🔊</span>
          {item.before}
          <input
            ref={input}
            lang="zh-CN"
            value={phase === 'shown' ? item.answer : typed}
            readOnly={finished}
            onChange={(e) => { setTyped(e.target.value); if (phase === 'wrong') setPhase('typing') }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (finished) advance(phase === 'right'); else submit() } }}
            aria-label="Từ còn thiếu"
            style={{ width }}
            className={`mx-1 rounded-xl px-2 py-0.5 text-center align-middle text-2xl outline-none ring-2 ${boxCls}`}
          />
          {item.after}
        </div>
        <p className="font-light text-stone-600 dark:text-slate-300">{item.vi}</p>
        {!finished && (
          <div className="flex items-center gap-2 text-sm">
            <button type="button" className="chip" onClick={() => setHint(true)}>💡 Gợi ý</button>
            {hint && <span className="text-stone-600 dark:text-slate-300">pinyin: <b className="font-medium">{item.answerPinyin}</b> · {item.answer.length} chữ</span>}
          </div>
        )}
        {phase === 'wrong' && <p className="text-sm text-rose-600 dark:text-rose-400">Chưa đúng, thử lại nhé. Bạn có thể nghe lại cả câu.</p>}
        {finished && (
          <div className={`rounded-2xl p-3 ${phase === 'right' ? 'bg-green-50/80 dark:bg-green-950/30' : 'bg-white/60 dark:bg-white/5'}`}>
            <p className="text-xs text-stone-500 dark:text-slate-400">{phase === 'right' ? (tries === 1 && !hint ? 'Chính xác ngay lần đầu! 🎉' : 'Đúng rồi!') : 'Đáp án:'}</p>
            <p className="hanzi mt-1 text-xl">{item.before}<span className="font-medium text-green-700 underline decoration-2 underline-offset-4 dark:text-green-400">{item.answer}</span>{item.after}</p>
            <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">{item.pinyin}</p>
          </div>
        )}
        {finished ? (
          <Button variant="primary" onClick={() => advance(phase === 'right')}>{i + 1 < d.items.length ? 'Câu tiếp →' : 'Xem kết quả'}</Button>
        ) : (
          <div className="space-y-2">
            <Button variant="primary" disabled={!typed.trim()} onClick={submit}>Kiểm tra</Button>
            <button type="button" className="w-full text-center text-sm text-stone-500 underline dark:text-slate-400" onClick={() => { setPhase('shown'); speak(full(item)) }}>Xem đáp án</button>
          </div>
        )}
      </div>
      <div className="mt-3"><NoVoiceNote /></div>
    </>
  )
}
