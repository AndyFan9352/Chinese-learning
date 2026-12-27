import { useEffect, useState } from 'react'
import { getChineseVoice, speak, ttsSupported } from '../lib/tts'

export function useHasVoice() {
  const [has, setHas] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    getChineseVoice().then((v) => alive && setHas(!!v))
    return () => { alive = false }
  }, [])
  return has
}

export function NoVoiceNote() {
  const has = useHasVoice()
  if (has !== false) return null
  return (
    <p className="rounded-2xl bg-white/60 p-3 text-xs font-light text-stone-600 ring-1 ring-white/80 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10">
      {ttsSupported()
        ? 'Máy chưa có giọng đọc tiếng Trung. Trên iPhone: Cài đặt › Trợ năng › Nội dung được đọc › Giọng nói › Tiếng Trung (Trung Quốc đại lục), tải một giọng rồi mở lại ứng dụng.'
        : 'Trình duyệt này không hỗ trợ đọc thành tiếng.'}
    </p>
  )
}

/** Slower reading of a recorded lesson. */
export function SlowChip({ voice }: { voice: { slow: boolean; toggleSlow: () => void } }) {
  return <button type="button" aria-pressed={voice.slow} onClick={voice.toggleSlow} className={`chip ${voice.slow ? 'chip-on' : ''}`}>Chậm</button>
}

/** `onSpeak` plays a recording instead of the phone's voice. */
export default function SpeakButton({ text, size = 'md', label, onSpeak }: { text: string; size?: 'sm' | 'md' | 'lg'; label?: string; onSpeak?: () => void }) {
  const cls = size === 'lg' ? 'h-12 w-12 text-2xl' : size === 'sm' ? 'h-7 w-7 text-sm' : 'h-9 w-9 text-lg'
  return (
    <button
      type="button"
      aria-label={label ?? `Nghe phát âm ${text}`}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (onSpeak) onSpeak(); else speak(text) }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600 active:bg-red-100 dark:bg-red-950/50 dark:text-red-300 ${cls}`}
    >
      🔊
    </button>
  )
}
