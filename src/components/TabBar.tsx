import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Hôm nay', icon: '今' },
  { to: '/vocab', label: 'Từ vựng', icon: '词' },
  { to: '/review', label: 'Ôn tập', icon: '复' },
  { to: '/grammar', label: 'Ngữ pháp', icon: '语' },
  { to: '/settings', label: 'Cài đặt', icon: '设' },
]

export default function TabBar() {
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
                  isActive ? 'text-red-600 dark:text-red-400' : 'text-stone-500 dark:text-slate-400'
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
