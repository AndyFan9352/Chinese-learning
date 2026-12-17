import HanziWriter from 'hanzi-writer'
import { useEffect, useRef, useState } from 'react'

const HAN = /\p{Script=Han}/u

/** Local copy first (precached for offline use), then the public CDN for other characters. */
async function loadChar(char: string) {
  const local = await fetch(new URL(`strokes/${encodeURIComponent(char)}.json`, document.baseURI)).catch(() => null)
  // A missing file can come back as the app's index.html, so check that it really is JSON.
  if (local?.ok && (local.headers.get('content-type') ?? '').includes('json')) {
    const data = await local.json().catch(() => null)
    if (data) return data
  }
  const cdn = await fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/${encodeURIComponent(char)}.json`)
  if (!cdn.ok) throw new Error('no stroke data')
  return cdn.json()
}

function CharWriter({ char, size }: { char: string; size: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const writer = useRef<HanziWriter | null>(null)
  const [failed, setFailed] = useState(false)
  const dark = document.documentElement.classList.contains('dark')

  useEffect(() => {
    if (!ref.current) return
    ref.current.innerHTML = ''
    setFailed(false)
    writer.current = HanziWriter.create(ref.current, char, {
      width: size,
      height: size,
      padding: 6,
      showOutline: true,
      strokeColor: dark ? '#f2f5f9' : '#141820',
      outlineColor: dark ? '#384152' : '#dde3ee',
      radicalColor: '#a8455d',
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 250,
      charDataLoader: (c, onLoad, onError) => { loadChar(c).then(onLoad).catch((e) => { setFailed(true); onError(e) }) },
    })
    return () => { writer.current = null }
  }, [char, size, dark])

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative rounded-2xl bg-white/70 dark:bg-white/5" style={{ width: size, height: size }}>
        {/* 米字格 practice grid */}
        <svg className="pointer-events-none absolute inset-0" width={size} height={size} aria-hidden>
          <g stroke={dark ? '#384152' : '#dde3ee'} strokeDasharray="4 4">
            <line x1="0" y1="0" x2={size} y2={size} />
            <line x1={size} y1="0" x2="0" y2={size} />
            <line x1={size / 2} y1="0" x2={size / 2} y2={size} />
            <line x1="0" y1={size / 2} x2={size} y2={size / 2} />
          </g>
        </svg>
        <div ref={ref} className="relative" />
        {failed && <span className="hanzi absolute inset-0 flex items-center justify-center text-6xl">{char}</span>}
      </div>
      {!failed && (
        <button className="text-xs text-red-600 underline dark:text-red-400" onClick={() => writer.current?.animateCharacter()}>
          ▶ Xem nét viết
        </button>
      )}
    </div>
  )
}

export default function StrokeOrder({ hanzi }: { hanzi: string }) {
  const chars = [...hanzi].filter((c) => HAN.test(c))
  const size = chars.length > 3 ? 72 : chars.length > 2 ? 96 : 120
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {chars.map((c, i) => <CharWriter key={`${c}-${i}`} char={c} size={size} />)}
    </div>
  )
}
