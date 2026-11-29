import { Heart, KeyRound, LayoutDashboard, LogOut, MapPin, Package, User } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/StoreContext'

const navItems = [
  { to: '/account', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/account/profile', label: 'My Profile', icon: User },
  { to: '/account/orders', label: 'My Orders', icon: Package },
  { to: '/account/addresses', label: 'Saved Addresses', icon: MapPin },
  { to: '/account/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/account/change-password', label: 'Change Password', icon: KeyRound },
]

/** Account area shell — emerald sidebar on desktop, scrollable tabs on mobile. */
export default function AccountLayout() {
  const { user, signOut, wishlistCount } = useStore()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const navLinkCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition ${
      isActive ? 'bg-gold text-emerald-deep shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white'
    }`

  return (
    <main className="bg-ivory py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">My Account</p>
            <h1 className="mt-1 font-display text-3xl text-emerald-deep">
              Hello, {user?.name.split(' ')[0] ?? 'Customer'}
            </h1>
          </div>
          <p className="text-sm text-ink/55">{user?.email}</p>
        </div>

        {/* Mobile tabs */}
        <nav className="mt-6 flex gap-2 overflow-x-auto pb-1 lg:hidden" aria-label="Account sections">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold transition ${
                  isActive ? 'bg-emerald-forest text-white' : 'bg-white text-emerald-deep ring-1 ring-gold/30'
                }`
              }
            >
              <Icon className="h-4 w-4 text-gold" /> {label}
              {to === '/account/wishlist' && wishlistCount > 0 ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-extrabold text-white">{wishlistCount}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[280px_1fr]">
          {/* Desktop sidebar */}
          <aside className="hidden rounded-3xl bg-emerald-deep p-4 shadow-card lg:block" aria-label="Account menu">
            <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold font-display text-xl text-emerald-deep">
                {(user?.name ?? 'C').charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold text-white">{user?.name}</span>
                <span className="block truncate text-xs text-white/60">{user?.email}</span>
              </span>
            </div>
            <nav className="mt-4 space-y-1">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navLinkCls}>
                  <Icon className="h-4 w-4" /> {label}
                  {to === '/account/wishlist' && wishlistCount > 0 ? (
                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-extrabold text-emerald-deep">{wishlistCount}</span>
                  ) : null}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </nav>
            <p className="mt-4 rounded-2xl bg-white/5 px-4 py-3 text-center text-xs leading-relaxed text-white/55 ring-1 ring-white/10">
              Technology with Blessings
            </p>
          </aside>

          <div className="min-w-0">
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  )
}
