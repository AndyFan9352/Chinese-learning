import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger'

const styles: Record<Variant, string> = {
  primary: 'bg-red-600 text-white active:bg-red-700',
  secondary: 'bg-stone-100 text-stone-900 active:bg-stone-200 dark:bg-slate-800 dark:text-slate-100 dark:active:bg-slate-700',
  danger: 'bg-white text-red-600 ring-1 ring-red-300 active:bg-red-50 dark:bg-slate-900 dark:ring-red-900',
}

export default function Button({ variant = 'secondary', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...rest}
      className={`w-full rounded-xl px-4 py-3 text-center font-semibold disabled:opacity-50 ${styles[variant]} ${className}`}
    />
  )
}
