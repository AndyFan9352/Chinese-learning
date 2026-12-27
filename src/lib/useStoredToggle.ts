import { useState } from 'react'

/** An on/off choice remembered on this device. */
export function useStoredToggle(key: string, initial: boolean): [boolean, () => void] {
  const [on, setOn] = useState(() => (localStorage.getItem(key) ?? String(initial)) === 'true')
  return [on, () => { localStorage.setItem(key, String(!on)); setOn(!on) }]
}
