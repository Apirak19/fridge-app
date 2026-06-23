import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Fridge', icon: '🧊', end: true },
  { to: '/menus', label: 'Menus', icon: '🍳', end: false },
  { to: '/shopping', label: 'Shop', icon: '🛒', end: false },
  { to: '/purchases', label: 'Spend', icon: '💸', end: false },
  { to: '/waste', label: 'Waste', icon: '🗑️', end: false },
]

export default function Layout() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col">
      <header className="safe-top sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
        <Link to="/" className="flex items-center gap-2 font-bold text-brand">
          <span className="text-xl">🧊</span> Fridge Tracker
        </Link>
        <div className="flex items-center gap-1">
          <button
            onClick={() => navigate('/add')}
            className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white"
            aria-label="Add item"
          >
            + Add
          </button>
          <NavLink
            to="/settings"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Settings"
          >
            ⚙️
          </NavLink>
        </div>
      </header>

      <main className="flex-1 px-4 py-4">
        <Outlet />
      </main>

      <nav className="safe-bottom sticky bottom-0 z-10 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                isActive ? 'text-brand' : 'text-slate-500'
              }`
            }
          >
            <span className="text-lg leading-none">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
