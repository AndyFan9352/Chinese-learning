import type { StoryVoice } from '../db/types'

export type VoiceId = 'female' | 'male'
type Voices = Partial<Record<VoiceId, StoryVoice>>

/** Kept apart from the app's own files, so an update of the app does not throw it away. */
const CACHE = 'story-audio'
/**
 * Speeds Andy chose by ear, as a share of the file; the pitch stays. In the
 * files the male voice needs 89% of the female one's time for a sentence, so at
 * 0.89 both take equally long.
 */
const SPEED: Record<VoiceId, { normal: number; slow: number }> = {
  female: { normal: 1, slow: 0.85 },
  male: { normal: 0.89, slow: 0.8 },
}
/** Give up on a file that has not started by then, and use the phone's voice. */
const START_TIMEOUT = 10_000

/**
 * The whole recording, from this phone when it was opened before. Playing from
 * memory makes jumps exact and works offline (iPhones ask servers for pieces
 * of a file, which cannot be cached).
 */
export async function loadRecording(file: string): Promise<Blob> {
  const cache = await globalThis.caches?.open(CACHE).catch(() => undefined)
  const kept = await cache?.match(file)
  if (kept) return kept.blob()
  const res = await fetch(file)
  if (!res.ok || /text\/html/.test(res.headers.get('content-type') ?? '')) throw new Error(`HTTP ${res.status}`)
  // An older recording of the same story goes away. A full phone still plays, it just keeps nothing.
  try {
    await cache?.delete(file, { ignoreSearch: true })
    await cache?.put(file, res.clone())
  } catch { /* storage full */ }
  return res.blob()
}

export const forgetRecording = async (file: string) => { await (await globalThis.caches?.open(CACHE))?.delete(file) }

/** Row of the sentence at this second: the last one that has begun. `stt` gives the number of each row. */
export function rowAt(times: StoryVoice['times'], stt: number[], t: number): number {
  let row = -1, begun = -1
  stt.forEach((n, i) => {
    const start = times[n][0]
    // Decoders may land a hair before the asked second.
    if (start <= t + 0.03 && start > begun) { row = i; begun = start }
  })
  return Math.max(row, 0)
}

interface Events {
  row: (i: number) => void
  playing: (on: boolean) => void
  ended: () => void
  /** The recording cannot be played; `wanted` when it should have been playing. */
  failed: (wanted: boolean) => void
}

/** The recordings of one story or lesson in one <audio>: iPhones only let an element go on playing that a tap has started. */
export class StoryAudio {
  /** Stop at the end of the sentence instead of reading on. */
  once = false
  /** Row to stop after when reading on; null reads to the end. */
  until: number | null = null
  private slow = false
  row: number
  private el = new Audio()
  private urls = new Map<VoiceId, string>()
  private used?: VoiceId
  /** Second to jump to once the file is known. */
  private target: number | null = null
  private wanted = false
  private dead = false
  private frame = 0
  private timer = 0
  private voices: Voices
  private stt: number[]
  private voice: VoiceId
  private on: Events

  constructor(voices: Voices, stt: number[], voice: VoiceId, row: number, on: Events) {
    this.voices = voices
    this.stt = stt
    this.voice = voice
    this.row = row
    this.on = on
    const el = this.el
    el.preload = 'metadata'
    el.addEventListener('loadedmetadata', () => this.jump())
    // Frames follow closely; timeupdate goes on when the phone is locked.
    el.addEventListener('timeupdate', () => this.follow())
    el.addEventListener('playing', () => clearTimeout(this.timer))
    el.addEventListener('play', () => { this.on.playing(true); this.tick() })
    // Also a phone call, or headphones taken out.
    el.addEventListener('pause', () => { if (!el.ended && !this.dead) this.stopped() })
    el.addEventListener('ended', () => { this.stopped(); this.on.ended() })
    el.addEventListener('error', () => this.fail())
    void this.prepare()
  }

  /** Bring the voices to the phone, the chosen one first. */
  private async prepare() {
    const order: VoiceId[] = this.voice === 'female' ? ['female', 'male'] : ['male', 'female']
    for (const v of order.filter((x) => this.voices[x])) {
      try {
        const blob = await loadRecording(this.voices[v]!.file)
        if (this.dead) return
        this.urls.set(v, URL.createObjectURL(blob))
        if (v === this.voice && !this.used) this.open()
      } catch { /* pressing play tries the address itself, and reports it */ }
    }
  }

  private open() {
    this.used = this.voice
    this.target = this.times(this.row)[0]
    this.el.src = this.urls.get(this.voice) ?? this.recording.file
    this.setSpeed()
  }

  private setSpeed() {
    const speed = SPEED[this.voice][this.slow ? 'slow' : 'normal']
    // Loading a file goes back to the default speed.
    this.el.defaultPlaybackRate = speed
    this.el.playbackRate = speed
  }

  /** Takes effect at once, also in the middle of a sentence. */
  setSlow(slow: boolean) {
    this.slow = slow
    this.setSpeed()
  }

  private get recording(): StoryVoice { return this.voices[this.voice]! }

  private times = (row: number) => this.recording.times[this.stt[row]]

  private jump() {
    if (this.target === null || this.el.readyState < 1) return
    this.el.currentTime = this.target
    this.target = null
  }

  /** Call from a tap: iPhones refuse sound that nobody asked for. */
  play(row?: number) {
    this.wanted = true
    if (row !== undefined) this.go(row)
    else if (this.once && this.el.currentTime >= this.times(this.row)[1] - 0.05) this.go(this.row)
    if (this.used !== this.voice) this.open()
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => { if (this.wanted && this.el.readyState < 3) this.fail() }, START_TIMEOUT)
    this.el.play().catch((e: DOMException) => {
      if (e.name === 'NotSupportedError') this.fail()
      else if (e.name === 'NotAllowedError') this.stopped()
    })
  }

  /** Move to a sentence, playing or not. */
  go(row: number) {
    this.row = row
    this.target = this.times(row)[0]
    if (this.used === this.voice) this.jump()
    this.on.row(row)
  }

  pause() {
    this.wanted = false
    clearTimeout(this.timer)
    this.el.pause()
  }

  /** Same sentence in the other voice, going on if it was playing. */
  setVoice(v: VoiceId) {
    if (v === this.voice) return
    const { wanted } = this
    this.voice = v
    this.open()
    if (wanted) this.play()
  }

  private stopped() {
    this.wanted = false
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    this.on.playing(false)
  }

  private tick = () => {
    cancelAnimationFrame(this.frame)
    if (this.el.paused || this.dead) return
    this.follow()
    this.frame = requestAnimationFrame(this.tick)
  }

  private follow() {
    const { el } = this
    if (this.dead || this.target !== null || el.seeking || el.paused) return
    if ((this.once || this.row === this.until) && el.currentTime >= this.times(this.row)[1]) return this.pause()
    const row = rowAt(this.recording.times, this.stt, el.currentTime)
    if (row !== this.row) { this.row = row; this.on.row(row) }
  }

  private fail() {
    if (this.dead) return
    const { wanted } = this
    // The kept copy may be the damaged one.
    void forgetRecording(this.recording.file).catch(() => {})
    this.close()
    this.on.playing(false)
    this.on.failed(wanted)
  }

  close() {
    this.dead = true
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    this.el.pause()
    this.el.removeAttribute('src')
    this.urls.forEach((u) => URL.revokeObjectURL(u))
  }
}
