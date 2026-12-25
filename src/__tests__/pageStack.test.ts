import type { Location } from 'react-router-dom'
import { expect, it } from 'vitest'
import { MAX_KEPT, nextStack, stepsPast, type PageEntry } from '../lib/pageStack'

const at = (pathname: string, search = ''): Location => ({ pathname, search, hash: '', state: null, key: pathname }) as Location
const open = (paths: string[]) => paths.reduce<PageEntry[]>((s, p, i) => nextStack(s, at(p), 'PUSH', i), [])

it('goes back to the very same screen', () => {
  const s = open(['/vocab', '/word/1', '/grammar/a'])
  const back = nextStack(s, at('/word/1'), 'POP', 1)
  expect(back.map((e) => e.uid)).toEqual([s[0].uid, s[1].uid])
})
it('keeps the screen when only its address changes, and opens links afresh', () => {
  const s = open(['/vocab'])
  expect(nextStack(s, at('/vocab', '?q=a'), 'REPLACE', 0)[0].uid).toBe(s[0].uid)
  expect(nextStack(s, at('/vocab'), 'PUSH', 1)[1].uid).not.toBe(s[0].uid)
})
it('keeps a limited number of screens', () => {
  expect(open(Array.from({ length: 20 }, (_, i) => `/word/${i}`))).toHaveLength(MAX_KEPT)
})
it('skips the pages of a deleted item', () => {
  expect(stepsPast(open(['/vocab', '/word/1', '/word/1/edit']), '/word/1')).toBe(2)
  expect(stepsPast(open(['/word/1/edit']), '/word/1')).toBeNull()
})
