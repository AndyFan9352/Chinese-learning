import type { Location } from 'react-router-dom'

/** One step of the browser history whose screen is kept, exactly as it was left. */
export interface PageEntry {
  /** Position in the browser history. */
  idx: number
  /** Identity of the screen: a new uid means a fresh screen. */
  uid: number
  location: Location
}

/** Screens kept in memory. Going back further than this opens the page afresh. */
export const MAX_KEPT = 12

let lastUid = 0

/**
 * The kept screens after a navigation, current one last. Going back finds the
 * earlier screen by its place in the history; opening a page adds a fresh one;
 * replacing the address (filters, search text) keeps the screen.
 */
export function nextStack(stack: PageEntry[], location: Location, action: 'PUSH' | 'POP' | 'REPLACE', idx: number): PageEntry[] {
  const same = action === 'PUSH' ? undefined : stack.find((e) => e.idx === idx && e.location.pathname === location.pathname)
  const below = stack.filter((e) => e.idx < idx)
  return [...below, { idx, uid: same?.uid ?? ++lastUid, location }].slice(-MAX_KEPT)
}

/** How many steps back to the closest screen that is not about this item, or null. */
export function stepsPast(stack: PageEntry[], pathname: string): number | null {
  const top = stack[stack.length - 1]
  const target = stack.findLast((e) => e.location.pathname !== pathname && !e.location.pathname.startsWith(`${pathname}/`))
  return top && target ? top.idx - target.idx : null
}

/** React Router keeps the history position in history.state. */
export const historyIndex = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0

/** The screen in view (kept screens each have their own <main>). */
export const visiblePage = () => [...document.querySelectorAll('main')].find((m) => m.clientHeight > 0)
