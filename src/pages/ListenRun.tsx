import { useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../components/Button'
import { DrillDone, DrillHeader, Marks, SpeedButtons } from '../components/Drill'
import { NoVoiceNote } from '../components/SpeakButton'
import { db } from '../db/db'
import { finishDrill } from '../db/drills'
import type { DrillResult, ListenItem } from '../db/types'
import { diffChars } from '../lib/dictation'
import { speak } from '../lib/tts'
import { useDrill } from './useDrill'

type Phase = 'typing' | 'wrong' | 'right' | 'shown'

/** Dictation: hear each sentence, type all of it, see the wrong characters marked. */
export default function ListenRun() {
  const { id = '' } = useParams()
  const { drill: d, next, missing } = useDrill('listen', id)
  const [i, setI] = useState(0)
  const [typed, setTyped] = useState('')
  const [phase, setPhase] = useState<Phase>('typing')
  const [tries, setTries] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [done, setDone] = useState<{ res: DrillResult; counted: boolean } | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)


  if (missing) return <p className="p-4">Không tìm thấy bài này.</p>
  if (!d) return null
  const item = d.items[i] as ListenItem
  const correct = results.filter(Boolean).length
  const check = diffChars(item?.zh ?? '', typed)

  function play(rate = 0.85) { speak(item.zh, rate) }

  function submit() {
    if (!typed.trim()) return
    setTries(tries + 1)
    if (check.ok) setPhase('right')
    else setPhase('wrong')
  }

  async function advance(ok: boolean) {
    const all = [...results, ok]
    setResults(all)
    if (i + 1 < d!.items.length) {
      setI(i + 1); setTyped(''); setPhase('typing'); setTries(0)
      speak((d!.items[i + 1] as ListenItem).zh)
      setTimeout(() => input.current?.focus(), 50)
      return
    }
    const before = await db.drillResults.where('drillId').equals(d!.id).toArray()
    const res = await finishDrill(d!, all.filter(Boolean).length)
    setDone({ res, counted: !before.some((b) => b.day === res.day) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function redo() { setI(0); setTyped(''); setPhase('typing'); setTries(0); setResults([]); setDone(null) }

  if (done) {
    const items = d.items as ListenItem[]
    return (
      <>
        <DrillHeader d={d} index={d.items.length} correct={done.res.correct} />
        <DrillDone d={d} result={done.res} counted={done.counted} next={next} onRedo={redo}
          missed={items.filter((_, k) => !results[k]).map((it) => ({ label: it.zh, vi: it.vi }))} />
      </>
    )
  }

  const finished = phase === 'right' || phase === 'shown'
  return (
    <>
      <DrillHeader d={d} index={i} correct={correct} />
      <div className="card space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <SpeedButtons onPlay={() => play()} onSlow={() => play(0.55)} />
          {item.speaker && <span className="hanzi rounded-full bg-white/70 px-3 py-1 text-sm text-stone-600 dark:bg-white/10 dark:text-slate-300">{item.speaker}</span>}
        </div>
        <p className="text-sm font-light text-stone-500 dark:text-slate-400">
          {i === 0 && !tries && !typed ? 'Nhấn 🔊 để nghe, rồi gõ lại cả câu bằng chữ Hán.' : 'Gõ lại cả câu bằng chữ Hán. Không cần gõ dấu câu.'}
        </p>
        <textarea
          ref={input}
          lang="zh-CN"
          rows={2}
          value={typed}
          readOnly={finished}
          onChange={(e) => { setTyped(e.target.value); if (phase === 'wrong') setPhase('typing') }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!finished) submit() } }}
          placeholder="Gõ câu bạn nghe được…"
          className={`hanzi w-full resize-none rounded-2xl bg-white/80 px-4 py-3 text-xl outline-none ring-1 dark:bg-white/5 ${phase === 'right' ? 'ring-green-400' : phase === 'wrong' ? 'ring-rose-300' : 'ring-white focus:ring-stone-400 dark:ring-white/10'}`}
        />
        {phase === 'wrong' && (
          <div className="rounded-2xl bg-rose-50/80 p-3 dark:bg-rose-950/30">
            <p className="text-xs text-rose-700 dark:text-rose-300">Chưa đúng. Chữ tô đỏ là chữ sai hoặc thừa:</p>
            <Marks marks={check.typed} className="mt-1 block text-xl" />
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">Còn thiếu {check.expected.filter((m) => !m.ok).length} chữ. Nghe lại và sửa nhé.</p>
          </div>
        )}
        {finished && (
          <div className={`rounded-2xl p-3 ${phase === 'right' ? 'bg-green-50/80 dark:bg-green-950/30' : 'bg-white/60 dark:bg-white/5'}`}>
            <p className="text-xs text-stone-500 dark:text-slate-400">{phase === 'right' ? (tries === 1 ? 'Chính xác ngay lần đầu! 🎉' : 'Đúng rồi!') : 'Đáp án (chữ đỏ là chữ bạn chưa nghe ra):'}</p>
            {phase === 'right' ? <p className="hanzi mt-1 text-xl">{item.zh}</p> : <Marks marks={check.expected} className="mt-1 block text-xl" />}
            <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">{item.pinyin}</p>
            <p className="text-sm font-light text-stone-500 dark:text-slate-400">{item.vi}</p>
          </div>
        )}
        {finished ? (
          <Button variant="primary" onClick={() => advance(phase === 'right')}>{i + 1 < d.items.length ? 'Câu tiếp →' : 'Xem kết quả'}</Button>
        ) : (
          <div className="space-y-2">
            <Button variant="primary" disabled={!typed.trim()} onClick={submit}>Kiểm tra</Button>
            <button type="button" className="w-full text-center text-sm text-stone-500 underline dark:text-slate-400" onClick={() => setPhase('shown')}>Xem đáp án</button>
          </div>
        )}
      </div>
      <div className="mt-3"><NoVoiceNote /></div>
    </>
  )
}
