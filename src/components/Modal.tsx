import type { ReactNode } from 'react'

export default function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="pb-safe w-full max-w-lg rounded-t-[2rem] bg-stone-50/95 p-6 shadow-xl ring-1 ring-white backdrop-blur-xl sm:rounded-[2rem] dark:bg-slate-900/95 dark:ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 text-xl font-normal">{title}</h2>
        {children}
      </div>
    </div>
  )
}
