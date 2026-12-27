import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { itemText } from '../db/drills'
import type { Drill, LessonAudio } from '../db/types'
import { StoryAudio } from '../lib/storyAudio'
import { speak, speakAll } from '../lib/tts'

/** Speeds of the phone's voice. */
const NORMAL = 0.85
const SLOW = 0.55

/**
 * Reads the sentences of a lesson: its recording when it has one that loads,
 * else the phone's voice. `texts` must stay the same array between renders.
 */
export function useLessonVoice(texts: string[], audio?: LessonAudio) {
  const [failed, setFailed] = useState(false)
  /** Reading on through several sentences, not a single one. */
  const [all, setAll] = useState(false)
  const [slow, setSlow] = useState(false)
  const engine = useRef<StoryAudio | null>(null)
  const cancel = useRef<(() => void) | null>(null)
  /** What was asked for last (`to`: last sentence to read on to), to go on with the phone's voice if the recording fails. */
  const asked = useRef<{ to: number | null; slow: boolean }>({ to: null, slow: false })

  const readOn = useCallback(async (from: number, to: number) => {
    setAll(true)
    cancel.current = await speakAll(texts.slice(from, to + 1), () => { setAll(false); cancel.current = null })
  }, [texts])

  const stop = useCallback(() => {
    cancel.current?.()
    engine.current?.pause()
    setAll(false)
  }, [])
  useEffect(() => stop, [stop])

  useEffect(() => {
    if (!audio || failed) return
    const a = new StoryAudio(audio, texts.map((_, i) => i + 1), 'female', 0, {
      row: () => {},
      playing: (on) => { if (!on) setAll(false) },
      ended: () => {},
      failed: (wanted) => {
        setFailed(true)
        setSlow(false)
        if (!wanted) return
        if (asked.current.to !== null) void readOn(a.row, asked.current.to)
        else void speak(texts[a.row], asked.current.slow ? SLOW : NORMAL)
      },
    })
    engine.current = a
    return () => { a.close(); engine.current = null }
  }, [audio, texts, failed, readOn])

  /** One sentence. */
  function say(i: number, slowly = false) {
    cancel.current?.()
    setAll(false)
    asked.current = { to: null, slow: slowly }
    const a = engine.current
    if (!a) return void speak(texts[i], slowly ? SLOW : NORMAL)
    a.once = true
    a.setSlow(slowly)
    a.play(i)
  }

  return {
    recorded: !!audio && !failed,
    all, slow, say, stop,
    /** Read on from one sentence to another (the whole lesson unless told), or stop. */
    toggleAll(from = 0, to = texts.length - 1) {
      if (all) return stop()
      asked.current = { to, slow }
      const a = engine.current
      if (!a) return void readOn(from, to)
      a.once = false
      a.until = to
      a.setSlow(slow)
      a.play(from)
      setAll(true)
    },
    /** Takes effect at once. */
    toggleSlow() {
      setSlow(!slow)
      engine.current?.setSlow(!slow)
    },
  }
}

export type LessonVoice = ReturnType<typeof useLessonVoice>

export function useDrillVoice(d: Drill): LessonVoice {
  return useLessonVoice(useMemo(() => d.items.map(itemText), [d]), d.audio)
}
