import { useCallback, useEffect, useRef, useState } from 'react'
import { itemText } from '../db/drills'
import type { Drill } from '../db/types'
import { StoryAudio } from '../lib/storyAudio'
import { speak, speakAll } from '../lib/tts'

/** Speeds of the phone's voice. */
const NORMAL = 0.85
const SLOW = 0.55

/** Reads the sentences of a lesson: its recording when it has one that loads, else the phone's voice. */
export function useDrillVoice(d: Drill) {
  const { audio, items } = d
  const [failed, setFailed] = useState(false)
  /** Reading the whole lesson, not a single sentence. */
  const [all, setAll] = useState(false)
  const [slow, setSlow] = useState(false)
  const engine = useRef<StoryAudio | null>(null)
  const cancel = useRef<(() => void) | null>(null)
  /** What was asked for last, to go on with the phone's voice if the recording fails. */
  const asked = useRef({ all: false, slow: false })

  const readAll = useCallback(async (from: number) => {
    setAll(true)
    cancel.current = await speakAll(items.slice(from).map(itemText), () => { setAll(false); cancel.current = null })
  }, [items])

  const stop = useCallback(() => {
    cancel.current?.()
    engine.current?.pause()
    setAll(false)
  }, [])
  useEffect(() => stop, [stop])

  useEffect(() => {
    if (!audio || failed) return
    const a = new StoryAudio(audio, items.map((_, i) => i + 1), 'female', 0, {
      row: () => {},
      playing: (on) => { if (!on) setAll(false) },
      ended: () => {},
      failed: (wanted) => {
        setFailed(true)
        if (!wanted) return
        if (asked.current.all) void readAll(a.row)
        else void speak(itemText(items[a.row]), asked.current.slow ? SLOW : NORMAL)
      },
    })
    engine.current = a
    return () => { a.close(); engine.current = null }
  }, [audio, items, failed, readAll])

  /** One sentence. */
  function say(i: number, slowly = false) {
    cancel.current?.()
    setAll(false)
    asked.current = { all: false, slow: slowly }
    const a = engine.current
    if (!a) return void speak(itemText(items[i]), slowly ? SLOW : NORMAL)
    a.once = true
    a.setSlow(slowly)
    a.play(i)
  }

  return {
    recorded: !!audio && !failed,
    all, slow, say, stop,
    toggleAll() {
      if (all) return stop()
      asked.current = { all: true, slow }
      const a = engine.current
      if (!a) return void readAll(0)
      a.once = false
      a.setSlow(slow)
      a.play(0)
      setAll(true)
    },
    /** For the whole text; takes effect at once. */
    toggleSlow() {
      setSlow(!slow)
      engine.current?.setSlow(!slow)
    },
  }
}

export type DrillVoice = ReturnType<typeof useDrillVoice>
