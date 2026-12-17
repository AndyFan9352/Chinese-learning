import { useMemo, useState } from 'react'
import type { Exercise } from '../db/types'
import { checkOrder, fillChoices, scrambledTokens, solvedSentence } from '../lib/exercise'
import { speak } from '../lib/tts'
import SpeakButton from './SpeakButton'

interface Props {
  exercise: Exercise
  /** Changes the shuffle; keep it stable while the same card is on screen. */
  seed: string
  onChecked: (correct: boolean) => void
}

/** One fill-in-the-blank or reorder exercise. Calls onChecked once the answer is checked. */
export default function ExerciseView({ exercise: ex, seed, onChecked }: Props) {
  const [result, setResult] = useState<boolean | null>(null)

  function finish(ok: boolean) {
    setResult(ok)
    onChecked(ok)
    speak(solvedSentence(ex))
  }

  return (
    <div className="w-full text-left">
      <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">
        {ex.type === 'fill' ? 'Chọn từ điền vào chỗ trống' : 'Sắp xếp thành câu đúng'}
      </p>
      {ex.vi && <p className="mt-1 text-sm text-stone-600 dark:text-slate-300">“{ex.vi}”</p>}
      {ex.type === 'fill' ? (
        <Fill key={ex.id + seed} ex={ex} seed={seed} done={result !== null} onAnswer={finish} />
      ) : (
        <Order key={ex.id + seed} ex={ex} seed={seed} done={result !== null} onAnswer={finish} />
      )}
      {result !== null && (
        <div className={`mt-4 rounded-xl p-3 ${result ? 'bg-green-50 dark:bg-green-950/40' : 'bg-rose-50 dark:bg-rose-950/40'}`}>
          <p className={`text-sm font-semibold ${result ? 'text-green-700 dark:text-green-400' : 'text-rose-700 dark:text-rose-400'}`}>
            {result ? '✓ Chính xác!' : '✗ Chưa đúng. Câu đúng là:'}
          </p>
          <div className="mt-1 flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="hanzi text-xl">{solvedSentence(ex)}</p>
              {ex.pinyin && <p className="text-sm text-stone-500 dark:text-slate-400">{ex.pinyin}</p>}
            </div>
            <SpeakButton text={solvedSentence(ex)} size="sm" />
          </div>
          {ex.hint && <p className="mt-1 text-sm">{ex.hint}</p>}
        </div>
      )}
    </div>
  )
}

function Fill({ ex, seed, done, onAnswer }: { ex: Exercise; seed: string; done: boolean; onAnswer: (ok: boolean) => void }) {
  const choices = useMemo(() => fillChoices(ex, seed), [ex, seed])
  const [picked, setPicked] = useState<string | null>(null)
  const answer = String(ex.answer)
  const [before, after = ''] = ex.prompt.split('___')
  return (
    <>
      <p className="hanzi mt-4 text-center text-2xl leading-relaxed">
        {before}
        <span
          className={`mx-1 inline-block min-w-12 border-b-2 px-1 text-center ${
            !picked ? 'border-stone-400 dark:border-slate-500' : picked === answer ? 'border-green-600 text-green-700 dark:text-green-400' : 'border-rose-600 text-rose-700 dark:text-rose-400'
          }`}
        >
          {picked ?? '\u00a0'}
        </span>
        {after}
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        {choices.map((c) => {
          const state = !done ? '' : c === answer ? 'ring-2 ring-green-600' : c === picked ? 'ring-2 ring-rose-600 opacity-80' : 'opacity-50'
          return (
            <button
              key={c}
              disabled={done}
              onClick={() => { setPicked(c); onAnswer(c === answer) }}
              className={`hanzi rounded-xl bg-stone-100 py-3 text-xl active:bg-stone-200 dark:bg-slate-800 dark:active:bg-slate-700 ${state}`}
            >
              {c}
            </button>
          )
        })}
      </div>
    </>
  )
}

function Order({ ex, seed, done, onAnswer }: { ex: Exercise; seed: string; done: boolean; onAnswer: (ok: boolean) => void }) {
  const answer = ex.answer as string[]
  const bank = useMemo(() => scrambledTokens(answer, seed), [answer, seed])
  const [picked, setPicked] = useState<number[]>([])
  const byId = new Map(bank.map((t) => [t.id, t.text]))
  const placed = picked.map((id) => byId.get(id)!)
  const end = ex.prompt.match(/[。？！]$/)?.[0] ?? ''
  return (
    <>
      <div className="mt-4 flex min-h-14 flex-wrap items-center gap-1.5 rounded-xl border-2 border-dashed border-stone-200 p-2 dark:border-slate-700">
        {picked.length === 0 && <span className="px-1 text-sm text-stone-400">Chạm vào các từ bên dưới theo đúng thứ tự</span>}
        {picked.map((id) => (
          <button
            key={id}
            disabled={done}
            onClick={() => setPicked(picked.filter((p) => p !== id))}
            className="hanzi rounded-lg bg-red-50 px-3 py-2 text-xl text-red-800 dark:bg-red-950/50 dark:text-red-200"
          >
            {byId.get(id)}
          </button>
        ))}
        {picked.length === bank.length && <span className="hanzi text-xl">{end}</span>}
      </div>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {bank.map((t) => (
          <button
            key={t.id}
            disabled={done || picked.includes(t.id)}
            onClick={() => setPicked([...picked, t.id])}
            className="hanzi rounded-lg bg-stone-100 px-3 py-2 text-xl active:bg-stone-200 disabled:opacity-25 dark:bg-slate-800 dark:active:bg-slate-700"
          >
            {t.text}
          </button>
        ))}
      </div>
      {!done && (
        <div className="mt-4 flex gap-2">
          <button
            className="flex-1 rounded-xl bg-stone-100 py-3 text-sm dark:bg-slate-800"
            disabled={!picked.length}
            onClick={() => setPicked([])}
          >
            Làm lại
          </button>
          <button
            className="flex-[2] rounded-xl bg-stone-900 py-3 font-semibold text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
            disabled={picked.length !== bank.length}
            onClick={() => onAnswer(checkOrder(placed, answer))}
          >
            Kiểm tra
          </button>
        </div>
      )}
    </>
  )
}
