import { useEffect, useState } from 'react'
import { loadStories } from '../db/stories'
import type { Story } from '../db/types'

export function useStories() {
  const [state, setState] = useState<{ stories?: Story[]; error: boolean }>({ error: false })
  useEffect(() => {
    let live = true
    loadStories().then((stories) => live && setState({ stories, error: false })).catch(() => live && setState({ error: true }))
    return () => { live = false }
  }, [])
  return state
}
