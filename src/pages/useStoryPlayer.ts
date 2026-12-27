import { useCallback, useEffect, useRef, useState } from 'react'
import { speak, speakAll } from '../lib/tts'
import { saveStoryPlace, storyPlace } from '../lib/unfinished'

const NORMAL = 0.85
const SLOW = 0.6

/** Reads a story sentence by sentence and keeps track of the current one. */
export function useStoryPlayer(id: string, texts: string[]) {
  const [at, setAt] = useState(() => storyPlace(id, texts.length))
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [slow, setSlow] = useState(false)
  /** Goes up with every start and stop, so callbacks of an older reading are ignored. */
  const run = useRef(0)
  const wanted = useRef(false)
  const stop = useRef<(() => void) | null>(null)

  const halt = useCallback(() => {
    run.current++
    wanted.current = false
    stop.current?.()
    stop.current = null
    setPlaying(false)
  }, [])
  // Also runs when the screen is left but kept for Back.
  useEffect(() => halt, [halt])
  useEffect(() => { saveStoryPlace(id, at) }, [id, at])

  async function play(from: number, isSlow = slow) {
    halt()
    const me = run.current
    wanted.current = true
    setAt(from)
    setEnded(false)
    setPlaying(true)
    const s = await speakAll(
      texts.slice(from),
      () => { if (me === run.current) { wanted.current = false; setPlaying(false); setEnded(true) } },
      isSlow ? SLOW : NORMAL,
      (i) => { if (me === run.current) setAt(from + i) },
    )
    if (me === run.current) stop.current = s
    else if (!wanted.current) s() // stopped while the voice was still loading
  }

  return {
    at, playing, slow, ended,
    toggle: () => (playing ? halt() : play(ended ? 0 : at)),
    /** Reading on: continue from there. Paused: hear only that sentence. */
    pick(i: number) {
      if (playing) return void play(i)
      setAt(i)
      setEnded(false)
      speak(texts[i], slow ? SLOW : NORMAL)
    },
    toggleSlow() {
      setSlow(!slow)
      if (playing) play(at, !slow)
    },
    reset() { halt(); setAt(0); setEnded(false) },
  }
}
