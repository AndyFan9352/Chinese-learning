import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { db } from '../db/db'
import { bestDrillScores, finishDrill, latestDrillResults, loadDrills, updateMissed, wrongLeft } from '../db/drills'
import type { Drill, DrillKind, DrillResult } from '../db/types'
import { correctCount, missedItems, type Mark, type Marks } from '../lib/drillRun'
import { clearDrillPlace, drillPlace, EMPTY_DRAFT, saveDrillPlace, type DrillDraft } from '../lib/unfinished'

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
 * An unfinished lesson continues where it was left. The lesson list links with
 * ?do=wrong or ?do=all, which skips the question, or ?do=restart.
 */
export function useDrillRun({ drill: d, last, best }: DrillData) {
  const [params, setParams] = useSearchParams()
  const [result, setResult] = useState(last)
  const lastMissed = (result?.missed ?? []).filter((i) => i < d.items.length)
  const ask = params.get('do')
  const [initial] = useState(() => {
    const n = d.items.length
    const whole = ask === 'restart' || ask === 'wrong' || ask === 'pick' ? undefined : drillPlace(d.id, false, n)
    const wrong = ask === 'restart' || ask === 'all' ? undefined : drillPlace(d.id, true, n)
    const onlyWrong = ask === 'wrong' ? lastMissed.length > 0 : !!wrong && (!whole || wrong.at > whole.at)
    return { onlyWrong, place: onlyWrong ? wrong : whole }
  })
  const { place } = initial
  const [stage, setStage] = useState<'choose' | 'run' | 'done'>(!place && (!ask || ask === 'pick') && wrongLeft(last, best) ? 'choose' : 'run')
  const [queue, setQueue] = useState<number[]>(() => place?.queue ?? (initial.onlyWrong ? lastMissed : d.items.map((_, i) => i)))
  const [pos, setPos] = useState(place?.pos ?? 0)
  const [marks, setMarks] = useState<Marks>(place?.marks ?? {})
  const [draft, setDraft] = useState<DrillDraft>(place?.draft ?? EMPTY_DRAFT)
  const [retry, setRetry] = useState(initial.onlyWrong)
  const [done, setDone] = useState<DrillDoneState | null>(null)

  /** Change the sentence being worked on (typed text, checked or not…). */
  const edit = useCallback((change: Partial<DrillDraft>) => setDraft((old) => ({ ...old, ...change })), [])

  // Save each change. Only looking at a lesson again must not overwrite a newer place.
  const kept = useRef<unknown[]>(ask === 'restart' ? [] : [queue, pos, marks, draft])
  const keptAt = useRef(place?.at ?? 0)
  useEffect(() => {
    const now = [queue, pos, marks, draft]
    if (stage !== 'run' || now.every((x, i) => x === kept.current[i])) return
    kept.current = now
    keptAt.current = Date.now()
    saveDrillPlace(d.id, retry, { queue, pos, marks, draft, items: d.items.length, at: keptAt.current })
  }, [d, stage, retry, queue, pos, marks, draft])

  // Runs again when Back returns to this screen: catch up if the lesson went further on another one.
  const latest = useRef({ retry, stage })
  useEffect(() => { latest.current = { retry, stage } }, [retry, stage])
  useEffect(() => {
    const newer = latest.current.stage === 'run' ? drillPlace(d.id, latest.current.retry, d.items.length) : undefined
    if (!newer || newer.at <= keptAt.current) return
    keptAt.current = newer.at
    kept.current = [newer.queue, newer.pos, newer.marks, newer.draft]
    setQueue(newer.queue); setPos(newer.pos); setMarks(newer.marks); setDraft(newer.draft)
  }, [d])

  // Opening the same address again (a reload) must continue, not restart once more.
  useEffect(() => { if (ask === 'restart') setParams({}, { replace: true }) }, [ask, setParams])

  // A double tap on the last button must not save the lesson twice.
  const saving = useRef(false)

  function start(onlyMissed: boolean, wrong = lastMissed) {
    setQueue(onlyMissed ? wrong : d.items.map((_, i) => i))
    setRetry(onlyMissed)
    setPos(0); setMarks({}); setDraft(EMPTY_DRAFT); setDone(null); setStage('run')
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
    if (pos + 1 < queue.length) { setPos(pos + 1); setDraft(EMPTY_DRAFT); return queue[pos + 1] }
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
    clearDrillPlace(d.id, retry)
    setResult(saved)
    setDraft(EMPTY_DRAFT)
    setDone({ result: saved, counted, right: correctCount(all), total: queue.length, missed, retry })
    setStage('done')
    saving.current = false
    return null
  }

  /** Whether a sentence's text may be shown in the whole-text tab without giving the answer away. */
  const revealed = (i: number) => stage === 'done' || i in marks || (stage === 'run' && !queue.includes(i))

  return { stage, last: result, queue, pos, draft, edit, index: queue[pos], marks, retry, done, lastMissed, start, startPicked, advance, revealed, correct: correctCount(marks) }
}

export type DrillRun = ReturnType<typeof useDrillRun>
