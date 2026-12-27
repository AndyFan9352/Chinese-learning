import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { storyLines, storyName } from '../db/stories'
import type { Story } from '../db/types'
import { StoryAudio, type VoiceId } from '../lib/storyAudio'
import { speak, speakAll } from '../lib/tts'
import { saveStoryPlace, storyPlace } from '../lib/unfinished'
import { useStoredToggle } from '../lib/useStoredToggle'

const NORMAL = 0.85
const SLOW = 0.6

/** Remembers across stories which voice was chosen. */
const VOICE_KEY = 'storyVoice'

/**
 * Reads a story and keeps track of the current sentence: with its recordings
 * when it has them, else (or when they cannot be loaded) with the phone's voice.
 */
export function useStoryPlayer(s: Story) {
  const { id, audio } = s
  const lines = useMemo(() => storyLines(s), [s])
  const [at, setAt] = useState(() => storyPlace(id, lines.length))
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [slow, setSlow] = useState(false)
  const [voice, setVoice] = useState<VoiceId>(() => (localStorage.getItem(VOICE_KEY) === 'male' ? 'male' : 'female'))
  const [once, toggleOnce] = useStoredToggle('storyOnce', false)
  const [failed, setFailed] = useState(false)
  const recorded = !!audio && !failed
  const engine = useRef<StoryAudio | null>(null)
  /** Goes up with every start and stop, so callbacks of an older reading are ignored. */
  const run = useRef(0)
  const wanted = useRef(false)
  const stop = useRef<(() => void) | null>(null)

  const halt = useCallback(() => {
    run.current++
    wanted.current = false
    stop.current?.()
    stop.current = null
    engine.current?.pause()
    setPlaying(false)
  }, [])
  // Also runs when the screen is left but kept for Back.
  useEffect(() => halt, [halt])
  useEffect(() => { saveStoryPlace(id, at) }, [id, at])

  /** The phone's voice. */
  async function read(from: number, isSlow = slow) {
    halt()
    const me = run.current
    wanted.current = true
    setAt(from)
    setEnded(false)
    setPlaying(true)
    const cancel = await speakAll(
      lines.slice(from).map((x) => x.zh),
      () => { if (me === run.current) { wanted.current = false; setPlaying(false); setEnded(true) } },
      isSlow ? SLOW : NORMAL,
      (i) => { if (me === run.current) setAt(from + i) },
    )
    if (me === run.current) stop.current = cancel
    else if (!wanted.current) cancel() // stopped while the voice was still loading
  }

  // What the recording needs from this render, without starting it again.
  const now = useRef({ at, voice, once, slow, read })
  useEffect(() => { now.current = { at, voice, once, slow, read } })

  useEffect(() => {
    if (!audio || failed) return
    const a = new StoryAudio(audio, lines.map((x) => x.stt), now.current.voice, now.current.at, {
      row: setAt,
      playing: setPlaying,
      ended: () => setEnded(true),
      failed: (go) => { setFailed(true); if (go) void now.current.read(a.row) },
    })
    a.once = now.current.once
    a.setSlow(now.current.slow)
    engine.current = a
    return () => { a.close(); engine.current = null }
  }, [audio, lines, failed])
  useEffect(() => { if (engine.current) engine.current.once = once }, [once])

  function toggle() {
    if (playing) return halt()
    const from = ended ? 0 : at
    setEnded(false)
    if (engine.current) engine.current.play(ended ? 0 : undefined)
    else void read(from)
  }
  /**
   * Go to a sentence. A recording plays on from there. With the phone's voice:
   * reading on, continue from there; paused, hear only that sentence.
   */
  function pick(i: number) {
    setEnded(false)
    if (engine.current) return engine.current.play(i)
    if (playing) return void read(i)
    setAt(i)
    void speak(lines[i].zh, slow ? SLOW : NORMAL)
  }

  // Name and buttons on the lock screen.
  const keys = useRef({ toggle, pick })
  useEffect(() => { keys.current = { toggle, pick } })
  useEffect(() => {
    const m = navigator.mediaSession
    if (!m || !recorded || !playing) return
    m.metadata = new MediaMetadata({ title: storyName(s), artist: s.title, artwork: [{ src: new URL('icons/icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] })
    const step = (d: number) => () => { const i = now.current.at + d; if (i >= 0 && i < lines.length) keys.current.pick(i) }
    m.setActionHandler('previoustrack', step(-1))
    m.setActionHandler('nexttrack', step(1))
  }, [s, lines, recorded, playing])

  return {
    at, playing, slow, ended, recorded, voice, once, toggleOnce,
    /** The story has recordings but they could not be loaded. */
    failed: !!audio && failed,
    retry() { halt(); setFailed(false) },
    toggle, pick, halt,
    chooseVoice(v: VoiceId) {
      localStorage.setItem(VOICE_KEY, v)
      setVoice(v)
      engine.current?.setVoice(v)
    },
    toggleSlow() {
      setSlow(!slow)
      if (engine.current) engine.current.setSlow(!slow)
      else if (playing) void read(at, !slow)
    },
    reset() { halt(); engine.current?.go(0); setAt(0); setEnded(false) },
  }
}
