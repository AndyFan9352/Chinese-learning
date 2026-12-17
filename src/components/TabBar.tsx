import { NavLink, useLocation } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Hôm nay', icon: '今' },
  { to: '/vocab', label: 'Từ vựng', icon: '词' },
  { to: '/review', label: 'Ôn tập', icon: '复' },
  { to: '/grammar', label: 'Ngữ pháp', icon: '语' },
  { to: '/settings', label: 'Cài đặt', icon: '设' },
]

// Detail pages belong to a tab too.
const ALSO_ACTIVE: Record<string, string[]> = { '/vocab': ['/word/', '/search'] }

export default function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
      <ul className="mx-auto flex max-w-lg">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-xs ${
                  isActive || ALSO_ACTIVE[t.to]?.some((p) => pathname.startsWith(p))
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-stone-500 dark:text-slate-400'
                }`
              }
            >
              <span className="hanzi text-xl leading-none">{t.icon}</span>
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
