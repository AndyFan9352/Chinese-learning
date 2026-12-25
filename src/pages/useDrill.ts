import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { db } from '../db/db'
import { bestDrillScores, finishDrill, latestDrillResults, loadDrills, updateMissed, wrongLeft } from '../db/drills'
import type { Drill, DrillKind, DrillResult } from '../db/types'
import { correctCount, missedItems, type Mark, type Marks } from '../lib/drillRun'

export interface DrillData { drill: Drill; next?: Drill; last?: DrillResult; best?: DrillResult }

/** The lesson with this id, the next one of the same level, and the last result. */
export function useDrill(kind: DrillKind, id: string) {
  const [state, setState] = useState<{ data?: DrillData; missing: boolean }>({ missing: false })
  useEffect(() => {
    let live = true
    Promise.all([loadDrills(kind), db.drillResults.where('drillId').equals(id).toArray()]).then(([all, results]) => {
      if (!live) return
      const drill = all.find((d) => d.id === id)
      if (!drill) return setState({ missing: true })
      const next = all.filter((d) => d.hsk === drill.hsk && d.order > drill.order).sort((a, b) => a.order - b.order)[0]
      setState({ data: { drill, next, last: latestDrillResults(results).get(id), best: bestDrillScores(results).get(id) }, missing: false })
    }).catch(() => live && setState({ missing: true }))
    return () => { live = false }
  }, [kind, id])
  return state
}

export interface DrillDoneState { result: DrillResult; counted: boolean; right: number; total: number; missed: number[]; retry: boolean }

/**
 * Walks through all sentences of a lesson, or only the ones missed last time.
 * The lesson list links with ?do=wrong or ?do=all, which skips the question.
 */
export function useDrillRun({ drill: d, last, best }: DrillData) {
  const [params] = useSearchParams()
  const [result, setResult] = useState(last)
  const lastMissed = (result?.missed ?? []).filter((i) => i < d.items.length)
  const ask = params.get('do')
  const [onlyWrong] = useState(ask === 'wrong' && lastMissed.length > 0)
  const [stage, setStage] = useState<'choose' | 'run' | 'done'>(!onlyWrong && ask !== 'all' && wrongLeft(last, best) ? 'choose' : 'run')
  const [queue, setQueue] = useState<number[]>(() => (onlyWrong ? lastMissed : d.items.map((_, i) => i)))
  const [pos, setPos] = useState(0)
  const [marks, setMarks] = useState<Marks>({})
  const [retry, setRetry] = useState(onlyWrong)
  const [done, setDone] = useState<DrillDoneState | null>(null)

  // A double tap on the last button must not save the lesson twice.
  const saving = useRef(false)

  function start(onlyMissed: boolean, wrong = lastMissed) {
    setQueue(onlyMissed ? wrong : d.items.map((_, i) => i))
    setRetry(onlyMissed)
    setPos(0); setMarks({}); setDone(null); setStage('run')
  }

  /** For an old result that did not record its wrong sentences: remember the ones picked by hand, then redo them. */
  async function startPicked(picked: number[]) {
    if (!result || !picked.length) return
    await updateMissed(result.id, picked)
    setResult({ ...result, missed: picked })
    start(true, picked)
  }

  /** Record the current sentence. Resolves to the next sentence's index, or null at the end. */
  async function advance(mark: Mark): Promise<number | null> {
    if (saving.current) return null
    const all = { ...marks, [queue[pos]]: mark }
    setMarks(all)
    if (pos + 1 < queue.length) { setPos(pos + 1); return queue[pos + 1] }
    saving.current = true
    const missed = missedItems(all)
    let saved: DrillResult
    let counted = false
    if (retry && result) {
      await updateMissed(result.id, missed)
      saved = { ...result, missed }
    } else {
      const before = await db.drillResults.where('drillId').equals(d.id).toArray()
      saved = await finishDrill(d, correctCount(all), missed)
      counted = !before.some((b) => b.day === saved.day)
    }
    setResult(saved)
    setDone({ result: saved, counted, right: correctCount(all), total: queue.length, missed, retry })
    setStage('done')
    saving.current = false
    return null
  }

  /** Whether a sentence's text may be shown in the whole-text tab without giving the answer away. */
  const revealed = (i: number) => stage === 'done' || i in marks || (stage === 'run' && !queue.includes(i))

  return { stage, last: result, queue, pos, index: queue[pos], marks, retry, done, lastMissed, start, startPicked, advance, revealed, correct: correctCount(marks) }
}

export type DrillRun = ReturnType<typeof useDrillRun>
