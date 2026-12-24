import { useEffect, useState } from 'react'
import { loadSpeaking } from '../db/speaking'
import type { SpeakLesson } from '../db/types'

export function useSpeaking() {
  const [state, setState] = useState<{ lessons?: SpeakLesson[]; error: boolean }>({ error: false })
  useEffect(() => {
    let live = true
    loadSpeaking().then((lessons) => live && setState({ lessons, error: false })).catch(() => live && setState({ error: true }))
    return () => { live = false }
  }, [])
  return state
}
