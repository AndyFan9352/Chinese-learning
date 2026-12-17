import { useLiveQuery } from 'dexie-react-hooks'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { db } from '../db/db'
import { splitTags } from '../db/edit'
import type { Example } from '../db/types'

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

/** Tag text box with chips for existing tags the user can tap to add. */
export function TagsInput({ value, onChange, table }: { value: string; onChange: (v: string) => void; table: 'words' | 'grammar' }) {
  const all = useLiveQuery(async () => (await db[table].orderBy('tags').uniqueKeys()).map(String).sort(), [table])
  const current = splitTags(value)
  const suggestions = (all ?? []).filter((t) => !current.includes(t)).slice(0, 12)
  return (
    <Field label="Thẻ" hint="Cách nhau bằng dấu phẩy, ví dụ: động vật, bài 3">
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="động vật, bài 3" />
      {suggestions.length > 0 && (
        <span className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((t) => (
            <button
              type="button"
              key={t}
              className="chip text-xs"
              onClick={() => onChange([...current, t].join(', '))}
            >
              + {t}
            </button>
          ))}
        </span>
      )}
    </Field>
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
