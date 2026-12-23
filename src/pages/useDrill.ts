import { useEffect, useState } from 'react'
import { loadDrills } from '../db/drills'
import type { Drill, DrillKind } from '../db/types'

/** The lesson with this id and the next one of the same level. */
export function useDrill(kind: DrillKind, id: string) {
  const [state, setState] = useState<{ drill?: Drill; next?: Drill; missing: boolean }>({ missing: false })
  useEffect(() => {
    let live = true
    loadDrills(kind).then((all) => {
      if (!live) return
      const drill = all.find((d) => d.id === id)
      const next = drill && all.filter((d) => d.hsk === drill.hsk && d.order > drill.order).sort((a, b) => a.order - b.order)[0]
      setState({ drill, next, missing: !drill })
    }).catch(() => live && setState({ missing: true }))
    return () => { live = false }
  }, [kind, id])
  return state
}
