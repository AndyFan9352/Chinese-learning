import { Activity, createContext, memo, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useNavigationType, type Location } from 'react-router-dom'
import { historyIndex, nextStack, stepsPast, type PageEntry } from '../lib/pageStack'

const StackContext = createContext<PageEntry[]>([])

/**
 * Keeps the screens you came from alive but hidden, so Back shows them exactly
 * as you left them: scroll position, filters, typed text, place in a lesson.
 */
export default function PageStack({ render }: { render: (location: Location) => ReactNode }) {
  const location = useLocation()
  const action = useNavigationType()
  const [seen, setSeen] = useState(location)
  const [stack, setStack] = useState<PageEntry[]>(() => nextStack([], location, 'POP', historyIndex()))
  if (seen !== location) {
    setSeen(location)
    setStack(nextStack(stack, location, action, historyIndex()))
  }
  return (
    <StackContext value={stack}>
      <div className="min-h-0 flex-1">
        {stack.map((e, i) => <Page key={e.uid} location={e.location} active={i === stack.length - 1} render={render} />)}
      </div>
    </StackContext>
  )
}

const Page = memo(function Page({ location, active, render }: { location: Location; active: boolean; render: (location: Location) => ReactNode }) {
  return (
    <Activity mode={active ? 'visible' : 'hidden'}>
      <Scroller>{render(location)}</Scroller>
    </Activity>
  )
})

/** The scrolling area of one screen. Browsers forget the position of hidden elements, so it is put back. */
function Scroller({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const top = useRef(0)
  useLayoutEffect(() => { ref.current!.scrollTop = top.current }, [])
  return (
    <main
      ref={ref}
      onScroll={(e) => { if (e.target === ref.current && ref.current.clientHeight > 0) top.current = ref.current.scrollTop }}
      className="pt-safe main-pad h-full overflow-y-auto px-4"
    >
      {children}
    </main>
  )
}

/** Go back one step. When the app was opened on this very page, go to `fallback` instead. */
export function useGoBack() {
  const nav = useNavigate()
  const stack = useContext(StackContext)
  const back = useCallback((fallback: string) => {
    if (historyIndex() > 0) nav(-1)
    else nav(fallback, { replace: true })
  }, [nav])
  /** After deleting an item: skip the screens that showed it. */
  const backPast = useCallback((pathname: string, fallback: string) => {
    const steps = stepsPast(stack, pathname)
    if (steps) nav(-steps)
    else nav(fallback, { replace: true })
  }, [nav, stack])
  return useMemo(() => ({ back, backPast }), [back, backPast])
}

export function BackButton({ fallback, label = 'Quay lại' }: { fallback: string; label?: string }) {
  const { back } = useGoBack()
  return (
    <button type="button" onClick={() => back(fallback)} className="-ml-2 px-2 py-1 text-sm text-stone-500 dark:text-slate-400">‹ {label}</button>
  )
}
