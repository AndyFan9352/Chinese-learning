import { beforeEach, expect, it } from 'vitest'
import { clearDrillPlace, drillPlace, EMPTY_DRAFT, readingAnswers, reloadUnfinished, saveDrillPlace, saveReadingAnswers } from '../lib/unfinished'

const memory = new Map<string, string>()
globalThis.localStorage = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) } as Storage
beforeEach(() => { memory.clear(); reloadUnfinished() })

const place = (pos: number, typed = '') => ({ queue: [0, 1, 2], pos, marks: { 0: 'ok' as const }, draft: { ...EMPTY_DRAFT, typed }, items: 3, at: 1 })

it('keeps the place after the app is closed', () => {
  saveDrillPlace('x', false, place(1, '我'))
  reloadUnfinished()
  expect(drillPlace('x', false, 3)).toEqual(place(1, '我'))
  expect(drillPlace('x', true, 3)).toBeUndefined()
})
it('ignores an untouched lesson and one whose sentences changed', () => {
  saveDrillPlace('x', false, place(0))
  expect(drillPlace('x', false, 3)).toBeUndefined()
  saveDrillPlace('x', false, place(1))
  expect(drillPlace('x', false, 4)).toBeUndefined()
})
it('finishing the whole lesson clears both rounds, the wrong round only itself', () => {
  saveDrillPlace('x', false, place(1)); saveDrillPlace('x', true, place(2))
  clearDrillPlace('x', true)
  expect(drillPlace('x', false, 3)).toBeDefined()
  saveDrillPlace('x', true, place(2)); clearDrillPlace('x', false)
  expect(drillPlace('x', true, 3)).toBeUndefined()
})
it('keeps reading answers, gaps included', () => {
  saveReadingAnswers('r', Object.assign([], { 2: false }))
  reloadUnfinished()
  expect(readingAnswers('r')).toEqual([undefined, undefined, false])
  saveReadingAnswers('r', [])
  expect(readingAnswers('r')).toEqual([])
})
