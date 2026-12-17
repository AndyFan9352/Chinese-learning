import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger'

const styles: Record<Variant, string> = {
  primary: 'bg-stone-900 text-white active:bg-stone-700 dark:bg-slate-100 dark:text-slate-900',
  secondary: 'bg-white/70 text-stone-900 ring-1 ring-white active:bg-white dark:bg-white/10 dark:text-slate-100 dark:ring-white/10',
  danger: 'bg-white/70 text-rose-600 ring-1 ring-rose-200 active:bg-rose-50 dark:bg-white/5 dark:ring-rose-900',
}

export default function Button({ variant = 'secondary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...rest}
      className={`w-full rounded-full px-4 py-3.5 text-center font-medium disabled:opacity-50 ${styles[variant]} ${className}`}
    />
  )
}
