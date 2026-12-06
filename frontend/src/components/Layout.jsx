import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import Brand from './Brand'

const LINKS = [
  ['/profile', 'Profile'],
  ['/matches', 'Matches'],
  ['/outreach', 'Outreach'],
]

const linkClass = ({ isActive }) =>
  `border-b-2 pb-1 text-sm transition-colors ${
    isActive
      ? 'border-accent font-medium text-ink'
      : 'border-transparent text-muted hover:text-ink'
  }`

export default function Layout() {
  const { email, logout } = useAuth()
  const navigate = useNavigate()

  function signOut() {
    logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4">
          <div className="flex items-center gap-10">
            <Brand to="/profile" />
            <nav className="flex items-center gap-6">
              {LINKS.map(([to, label]) => (
                <NavLink key={to} to={to} className={linkClass}>
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="chip hidden sm:inline-flex">{email || 'Signed in'}</span>
            <button className="btn btn-quiet !py-1.5" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}