import { findDuplicateWord, saveWord } from './edit'
import { addToStudy } from './review'
import type { Story, StoryLine } from './types'

let cache: Promise<Story[]> | undefined

/** Stories ship as JSON next to the app (cached offline by the service worker). */
export function loadStories(): Promise<Story[]> {
  if (!cache) {
    cache = fetch('data/stories.json').then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      return r.json() as Promise<Story[]>
    })
    cache.catch(() => { cache = undefined })
  }
  return cache
}

export const storyLines = (s: Story): StoryLine[] => s.sections.flatMap((x) => x.lines)

export const storyName = (s: Story) => (s.part ? `${s.topic} · Phần ${s.part}` : s.topic)

/** Stories in list order, the parts of one story together. */
export function groupStories(list: Story[]): { topic: string; parts: Story[] }[] {
  const groups = new Map<string, Story[]>()
  for (const s of list) groups.set(s.topic, [...(groups.get(s.topic) ?? []), s])
  return [...groups].map(([topic, parts]) => ({ topic, parts }))
}

/**
 * Put a key word at the front of the new cards. Words outside the built-in list
 * are first saved as the user's own word, with the story's sentence as example.
 */
export async function studyStoryWord(s: Story, w: Story['words'][number]) {
  let id = w.wordId
  if (!id) {
    const line = w.line === undefined ? undefined : storyLines(s)[w.line]
    const word = (await findDuplicateWord(w.hanzi, w.pinyin)) ??
      (await saveWord({ hanzi: w.hanzi, pinyin: w.pinyin, meanings: [w.vi], tags: [s.topic], examples: line ? [{ zh: line.zh, pinyin: line.pinyin, vi: line.vi }] : [] }))
    id = word.id
  }
  await addToStudy('word', id)
}
