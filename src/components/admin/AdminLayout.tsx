import { useState } from 'react'
import {
  Boxes,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Star,
  Store,
  TicketPercent,
  Users,
  X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/StoreContext'

const navItems = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/categories', label: 'Categories', icon: Boxes },
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent },
  { to: '/admin/banners', label: 'Banners', icon: Image },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

/** Admin shell — deep emerald sidebar on desktop, drawer on mobile. */
export default function AdminLayout() {
  const { user, signOut } = useStore()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
      isActive ? 'bg-gold text-emerald-deep shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white'
    }`

  const nav = (
    <>
      <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gold font-display text-lg text-emerald-deep">
          {(user?.name ?? 'A').charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-bold text-white">{user?.name}</span>
          <span className="block truncate text-xs text-gold-light">Administrator</span>
        </span>
      </div>
      <nav className="mt-4 space-y-1" aria-label="Admin sections">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={linkCls} onClick={() => setMobileOpen(false)}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 space-y-1 border-t border-white/10 pt-4">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold text-white/85 transition hover:bg-white/10 hover:text-white">
          <Store className="h-4 w-4" /> View Store
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold text-white/85 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>
    </>
  )

  return (
    <div className="bg-ivory">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between bg-emerald-deep px-4 py-3 text-white lg:hidden">
        <span className="font-display text-lg">Admin Dashboard</span>
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle admin menu"
          aria-expanded={mobileOpen}
          className="rounded-lg p-2 hover:bg-white/10"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {mobileOpen ? (
        <div className="bg-emerald-deep px-4 pb-5 lg:hidden">
          {nav}
        </div>
      ) : null}

      <div className="mx-auto flex max-w-7xl items-start gap-6 px-4 py-6 sm:px-6">
        <aside className="sticky top-6 hidden w-64 shrink-0 rounded-3xl bg-emerald-deep p-4 shadow-card lg:block" aria-label="Admin menu">
          <p className="px-2 pb-3 pt-1 font-display text-lg text-white">
            Admin <span className="text-gold-light">Dashboard</span>
          </p>
          {nav}
        </aside>
        <main className="min-w-0 flex-1" aria-label="Admin content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
