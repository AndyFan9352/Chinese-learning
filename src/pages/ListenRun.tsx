import { useRef } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../components/Button'
import { DrillShell, Marks, SpeedButtons } from '../components/Drill'
import { SentenceGrammar } from '../components/LessonGrammar'
import { NoVoiceNote } from '../components/SpeakButton'
import type { ListenItem } from '../db/types'
import { diffChars } from '../lib/dictation'
import { visiblePage } from '../lib/pageStack'
import { useDrill, useDrillRun, type DrillData } from './useDrill'
import { useDrillVoice } from './useLessonVoice'

/** Dictation: hear each sentence, type all of it, see the wrong characters marked. */
export default function ListenRun() {
  const { id = '' } = useParams()
  const { data, missing } = useDrill('listen', id)
  if (missing) return <p className="p-4">Không tìm thấy bài này.</p>
  return data ? <Run {...data} /> : null
}

function Run(data: DrillData) {
  const { drill: d, next } = data
  const run = useDrillRun(data)
  const voice = useDrillVoice(d)
  const { typed, phase, tries } = run.draft
  const input = useRef<HTMLTextAreaElement>(null)

  const item = d.items[run.index] as ListenItem
  const check = diffChars(item?.zh ?? '', typed)

  function submit() {
    if (!typed.trim()) return
    run.edit({ tries: tries + 1, phase: check.ok ? 'right' : 'wrong' })
  }

  async function advance() {
    const nextIndex = await run.advance(phase === 'shown' ? 'shown' : tries > 1 ? 'fixed' : 'ok')
    if (nextIndex === null) { visiblePage()?.scrollTo({ top: 0, behavior: 'smooth' }); return }
    voice.say(nextIndex)
    setTimeout(() => input.current?.focus(), 50)
  }

  const finished = phase === 'right' || phase === 'shown'
  return (
    <DrillShell d={d} next={next} run={run} voice={voice}>
      <div className="card space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <SpeedButtons onPlay={() => voice.say(run.index)} onSlow={() => voice.say(run.index, true)} />
          {item.speaker && <span className="hanzi rounded-full bg-white/70 px-3 py-1 text-sm text-stone-600 dark:bg-white/10 dark:text-slate-300">{item.speaker}</span>}
        </div>
        <p className="text-sm font-light text-stone-500 dark:text-slate-400">
          {run.pos === 0 && !tries && !typed ? 'Nhấn 🔊 để nghe, rồi gõ lại cả câu bằng chữ Hán.' : 'Gõ lại cả câu bằng chữ Hán. Không cần gõ dấu câu.'}
        </p>
        <textarea
          ref={input}
          lang="zh-CN"
          rows={2}
          value={typed}
          readOnly={finished}
          onChange={(e) => run.edit({ typed: e.target.value, phase: phase === 'wrong' ? 'typing' : phase })}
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
            <SentenceGrammar zh={item.zh} />
          </div>
        )}
        {finished ? (
          <Button variant="primary" onClick={advance}>{run.pos + 1 < run.queue.length ? 'Câu tiếp →' : 'Xem kết quả'}</Button>
        ) : (
          <div className="space-y-2">
            <Button variant="primary" disabled={!typed.trim()} onClick={submit}>Kiểm tra</Button>
            <button type="button" className="w-full text-center text-sm text-stone-500 underline dark:text-slate-400" onClick={() => run.edit({ phase: 'shown' })}>Xem đáp án</button>
          </div>
        )}
      </div>
      {!voice.recorded && <div className="mt-3"><NoVoiceNote /></div>}
    </DrillShell>
  )
}
