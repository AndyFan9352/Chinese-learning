import type { Drill, SrsCard } from '../db/types'
import { memoryInfo } from './memory'
import { grammarIn } from './sentenceGrammar'

export type GrammarStatus = 'known' | 'learning' | 'new'

/** How well a grammar point is remembered, in the three groups shown in lessons. */
export function grammarStatus(card?: SrsCard | null): GrammarStatus {
  const { stage } = memoryInfo(card)
  return stage === 0 ? 'new' : stage >= 4 ? 'known' : 'learning'
}

/** Sentence indexes of a lesson for each grammar point used in it, most used first. */
export function lessonGrammar(d: Drill): Map<string, number[]> {
  const found = new Map<string, number[]>()
  d.items.forEach((it, i) => {
    for (const id of grammarIn('zh' in it ? it.zh : it.before + it.answer + it.after)) {
      found.set(id, [...(found.get(id) ?? []), i])
    }
  })
  return new Map([...found].sort((a, b) => b[1].length - a[1].length))
}
