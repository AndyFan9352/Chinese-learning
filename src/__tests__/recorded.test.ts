import 'fake-indexeddb/auto'
import { existsSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { itemText } from '../db/drills'
import { readingAudio } from '../db/readings'
import { speakStarts, speakTexts } from '../db/speaking'
import type { Drill, LessonAudio, Reading, SpeakLesson } from '../db/types'

const load = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const readings = load('public/data/hsk-readings.json') as Reading[]
const readingRecordings = load('public/data/reading-audio.json') as Record<string, LessonAudio>
const speaking = load('public/data/speaking.json') as SpeakLesson[]

/** The recording exists and says exactly the sentences the app shows, in the same order. */
function check(folder: string, id: string, texts: string[], audio?: LessonAudio) {
  const { file, times } = audio!.female
  expect(existsSync(`public/${file.split('?')[0]}`), file).toBe(true)
  expect(Object.keys(times).map(Number)).toEqual(texts.map((_, i) => i + 1))
  const said = load(`scripts/audio/${folder}/${id}.json`) as { lines: { stt: number; text: string }[] }
  expect(said.lines.map((l) => l.text)).toEqual(texts)
}

describe('recorded lessons', () => {
  it('cover every listening and fill-in lesson', () => {
    for (const d of load('public/data/hsk-listening.json') as Drill[]) check('listen', d.id, d.items.map(itemText), d.audio)
    for (const d of load('public/data/hsk-cloze.json') as Drill[]) check('cloze', d.id, d.items.map(itemText), d.audio)
  })
  it('cover every built-in reading', () => {
    for (const r of readings) check('reading', r.id, r.lines.map((l) => l.zh), readingRecordings[r.id])
  })
  it('cover every speaking topic, each part found where the app looks for it', () => {
    for (const l of speaking) {
      const texts = speakTexts(l)
      check('speak', l.id, texts, l.audio)
      const at = speakStarts(l)
      l.conversations.forEach((c, i) => expect(texts[at.conversations[i]]).toBe(c.lines[0].zh))
      l.words.forEach((w, i) => expect(texts.slice(at.words + 2 * i, at.words + 2 * i + 2)).toEqual([w.hanzi, w.example.zh]))
      l.grammar.forEach((g, i) => expect(texts[at.grammar[i]]).toBe(g.examples[0].zh))
    }
  })
})

describe('which readings have a recording', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('leaves out changed readings and the user\'s own', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify(readingRecordings)))
    const r: Reading = { ...readings[0], source: 'builtin' }
    expect(await readingAudio(r)).toEqual(readingRecordings[r.id])
    expect(await readingAudio({ ...r, edited: true })).toBeUndefined()
    expect(await readingAudio({ ...r, source: 'user' })).toBeUndefined()
    expect(await readingAudio({ ...r, lines: r.lines.slice(1) })).toBeUndefined()
  })
})
