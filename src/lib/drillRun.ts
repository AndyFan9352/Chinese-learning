/** How a sentence went: right first time, right after a mistake, or answer shown. */
export type Mark = 'ok' | 'fixed' | 'shown'

export type Marks = Record<number, Mark>

/** Sentences worth redoing: any that were not right first time. */
export function missedItems(marks: Marks): number[] {
  return Object.keys(marks).map(Number).filter((i) => marks[i] !== 'ok').sort((a, b) => a - b)
}

/** Sentences answered right in the end, also after a mistake. */
export function correctCount(marks: Marks): number {
  return Object.values(marks).filter((m) => m !== 'shown').length
}
