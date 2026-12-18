import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { allTags, splitTags } from '../db/edit'
import type { Example } from '../db/types'
import { POS_LABELS } from '../lib/pos'
import { fold } from '../lib/search'

export const inputCls =
  'w-full rounded-2xl bg-white/75 px-4 py-3 text-base outline-none ring-1 ring-white placeholder:text-stone-400 focus:ring-2 focus:ring-stone-400 dark:bg-white/5 dark:ring-white/10 dark:placeholder:text-slate-500 dark:focus:ring-slate-500'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block px-1">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-xs font-light text-stone-500 dark:text-slate-400">{hint}</span>}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input autoComplete="off" {...props} className={`${inputCls} ${props.className ?? ''}`} />
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${inputCls} resize-none ${props.className ?? ''}`} />
}

export function FormCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card space-y-3 p-4">
      <p className="text-lg font-light">{title}</p>
      {children}
    </section>
  )
}

function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <span className="label mb-1.5 block px-1">{label}</span>
      {children}
      {hint && <span className="mt-1 block px-1 text-xs font-light text-stone-500 dark:text-slate-400">{hint}</span>}
    </div>
  )
}

/**
 * Tags as chips. Typing filters the tags already in use; Enter, comma or a tap
 * adds one, and a name that doesn't exist yet becomes a new tag.
 */
export function TagsInput({ value, onChange, table }: { value: string; onChange: (v: string) => void; table: 'words' | 'grammar' }) {
  const all = useLiveQuery(() => allTags(table), [table])
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const current = splitTags(value)
  const q = fold(text.trim().replace(/^#/, ''))
  const unused = (all ?? []).filter((t) => !current.includes(t))
  const matches = q
    ? unused.filter((t) => fold(t).includes(q)).sort((a, b) => Number(!fold(a).startsWith(q)) - Number(!fold(b).startsWith(q)))
    : unused
  const exact = (all ?? []).some((t) => fold(t) === q) || current.some((t) => fold(t) === q)
  const add = (t: string) => {
    const tag = t.trim().replace(/^#/, '')
    if (tag && !current.includes(tag)) onChange([...current, tag].join(', '))
    setText('')
  }
  const remove = (t: string) => onChange(current.filter((x) => x !== t).join(', '))

  return (
    <Group label="Thẻ" hint="Gõ để tìm thẻ đã có, hoặc gõ tên mới rồi nhấn Enter để tạo thẻ.">
      <div className={`${inputCls} flex flex-wrap items-center gap-1.5 !py-2`}>
        {current.map((t) => (
          <span key={t} className="chip-on flex items-center gap-1 rounded-full py-1 pl-3 pr-1.5 text-sm">
            #{t}
            <button type="button" aria-label={`Bỏ thẻ ${t}`} className="flex h-5 w-5 items-center justify-center rounded-full text-xs opacity-70" onClick={() => remove(t)}>✕</button>
          </span>
        ))}
        <input
          value={text}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            const v = e.target.value
            if (/[,;]/.test(v)) { v.split(/[,;]/).slice(0, -1).forEach(add); setText(v.split(/[,;]/).pop() ?? ''); return }
            setText(v)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text) }
            else if (e.key === 'Backspace' && !text && current.length) remove(current[current.length - 1])
          }}
          placeholder={current.length ? 'Thêm thẻ…' : 'động vật, bài 3…'}
          className="min-w-24 flex-1 bg-transparent py-1 text-base outline-none placeholder:text-stone-400 dark:placeholder:text-slate-500"
        />
      </div>
      {(open || q) && (matches.length > 0 || (q && !exact)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q && !exact && (
            <button type="button" className="chip border border-dashed border-stone-400 text-xs ring-0" onMouseDown={(e) => e.preventDefault()} onClick={() => add(text)}>
              + Tạo thẻ “{text.trim().replace(/^#/, '')}”
            </button>
          )}
          {matches.slice(0, 12).map((t) => (
            <button type="button" key={t} className="chip text-xs" onMouseDown={(e) => e.preventDefault()} onClick={() => add(t)}>
              #{t}
            </button>
          ))}
        </div>
      )}
    </Group>
  )
}

/** Numbered list of meanings: edit, reorder, remove, add. */
export function MeaningsEditor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const set = (i: number, v: string) => onChange(value.map((m, j) => (j === i ? v : m)))
  const move = (i: number, d: number) => {
    const next = value.slice()
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <Group label="Nghĩa tiếng Việt" hint="Mỗi dòng là một nghĩa. Nghĩa đầu tiên là nghĩa chính khi ôn tập.">
      <ol className="space-y-2">
        {value.map((m, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="w-5 shrink-0 text-center text-sm text-stone-400">{i + 1}</span>
            <Input value={m} onChange={(e) => set(i, e.target.value)} placeholder={i === 0 ? 'học' : 'nghĩa khác'} aria-label={`Nghĩa ${i + 1}`} />
            <span className="flex shrink-0 flex-col">
              <button type="button" aria-label="Lên" disabled={i === 0} className="px-1 text-xs text-stone-500 disabled:opacity-25" onClick={() => move(i, -1)}>▲</button>
              <button type="button" aria-label="Xuống" disabled={i === value.length - 1} className="px-1 text-xs text-stone-500 disabled:opacity-25" onClick={() => move(i, 1)}>▼</button>
            </span>
            <button type="button" aria-label="Xoá nghĩa" disabled={value.length === 1} className="shrink-0 px-1 text-sm text-rose-600 disabled:opacity-25 dark:text-rose-400" onClick={() => onChange(value.filter((_, j) => j !== i))}>✕</button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn-soft mt-2 w-full py-3 text-sm" onClick={() => onChange([...value, ''])}>+ Thêm nghĩa</button>
    </Group>
  )
}

/** Tap a star to set popularity (1–5); tap the same star again to clear. */
export function StarsPicker({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <Group label="Độ phổ biến" hint={value ? STAR_HINT[value] : 'Chưa đặt'}>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            key={n}
            aria-label={`${n} sao`}
            onClick={() => onChange(value === n ? undefined : n)}
            className={`text-3xl leading-none ${value && n <= value ? 'text-amber-500' : 'text-stone-300 dark:text-slate-600'}`}
          >
            ★
          </button>
        ))}
      </div>
    </Group>
  )
}
const STAR_HINT: Record<number, string> = {
  1: 'Hiếm gặp', 2: 'Ít gặp', 3: 'Thông dụng', 4: 'Phổ biến', 5: 'Rất phổ biến',
}

/** Toggle word-type labels (dt, đgt, tt…). */
export function PosPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Group label="Từ loại">
      <div className="flex flex-wrap gap-1.5">
        {POS_LABELS.map(({ abbr, name }) => {
          const on = value.includes(abbr)
          return (
            <button
              type="button"
              key={abbr}
              onClick={() => onChange(on ? value.filter((x) => x !== abbr) : POS_LABELS.map((l) => l.abbr).filter((a) => a === abbr || value.includes(a)))}
              className={`chip text-xs ${on ? 'chip-on' : ''}`}
            >
              {abbr} <span className="opacity-60">{name}</span>
            </button>
          )
        })}
      </div>
    </Group>
  )
}

/** Editable list of example sentences. */
export function ExamplesEditor({ value, onChange }: { value: Example[]; onChange: (v: Example[]) => void }) {
  const set = (i: number, patch: Partial<Example>) => onChange(value.map((e, j) => (j === i ? { ...e, ...patch } : e)))
  return (
    <div className="space-y-3">
      {value.map((e, i) => (
        <div key={i} className="space-y-2 rounded-3xl bg-white/50 p-3 ring-1 ring-white/80 dark:bg-white/5 dark:ring-white/10">
          <div className="flex items-center justify-between px-1">
            <span className="label">Ví dụ {i + 1}</span>
            <button type="button" className="text-xs text-rose-600 dark:text-rose-400" onClick={() => onChange(value.filter((_, j) => j !== i))}>
              Xoá
            </button>
          </div>
          <Input className="hanzi" value={e.zh} onChange={(ev) => set(i, { zh: ev.target.value })} placeholder="我喜欢喝茶。" />
          <Input value={e.pinyin ?? ''} onChange={(ev) => set(i, { pinyin: ev.target.value })} placeholder="Pinyin (tuỳ chọn): wo3 xi3 huan5 he1 cha2" />
          <Input value={e.vi ?? ''} onChange={(ev) => set(i, { vi: ev.target.value })} placeholder="Nghĩa tiếng Việt" />
        </div>
      ))}
      <button type="button" className="btn-soft w-full py-3 text-sm" onClick={() => onChange([...value, { zh: '', source: 'user' }])}>
        + Thêm ví dụ
      </button>
    </div>
  )
}

export function Errors({ list }: { list: string[] }) {
  if (!list.length) return null
  return (
    <div className="rounded-3xl bg-rose-50 p-4 text-sm text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-900">
      {list.map((e) => <p key={e}>• {e}</p>)}
    </div>
  )
}
