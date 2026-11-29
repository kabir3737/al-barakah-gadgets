import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Heart, LogOut, Menu, Phone, Search, ShieldCheck, ShoppingCart, Truck, User, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useCatalogCategories } from '../../lib/catalog'
import { useBrandAssets } from '../../lib/brand'
import { isAdmin } from '../../lib/admin/roles'
import { brand } from '../../styles/tokens'
import { useStore } from '../../store/StoreContext'
import { resolveIcon } from '../../lib/icons'
import { formatPrice } from '../../data/products'

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop' },
  { to: '/new-arrivals', label: 'New Arrivals' },
  { to: '/best-sellers', label: 'Best Sellers' },
  { to: '/offers', label: 'Special Offers' },
  { to: '/contact', label: 'Contact' },
]

/**
 * Desktop nav — small-caps luxury links with a gold underline bar
 * under the active page (no pill background, so the emerald stays clean).
 */
function linkCls({ isActive }: { isActive: boolean }) {
  return `relative px-3.5 py-2.5 text-[13px] font-bold uppercase tracking-[0.14em] transition ${
    isActive
      ? 'text-gold-light after:absolute after:inset-x-3.5 after:bottom-0 after:h-0.5 after:rounded-full after:bg-gold'
      : 'text-white/85 hover:text-gold-light'
  }`
}

/** Mobile nav keeps the soft pill treatment for touch targets. */
function mobileLinkCls({ isActive }: { isActive: boolean }) {
  return `rounded-full px-3.5 py-2 text-sm font-semibold transition ${
    isActive ? 'bg-white/10 text-gold-light' : 'text-white/85 hover:bg-white/10 hover:text-white'
  }`
}

export default function Header() {
  const navigate = useNavigate()
  const { cartCount, wishlistCount, user, signOut, openCart, settings } = useStore()
  const categories = useCatalogCategories()
  const { logo } = useBrandAssets()
  const [isAdminUser, setIsAdminUser] = useState(false)
  useEffect(() => {
    let cancelled = false
    isAdmin(user).then((v) => { if (!cancelled) setIsAdminUser(v) })
    return () => { cancelled = true }
  }, [user])
  const [mobileOpen, setMobileOpen] = useState(false)
  const [catOpen, setCatOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [query, setQuery] = useState('')
  const catRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCatOpen(false)
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    setMobileOpen(false)
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop')
  }

  return (
    <header className="sticky top-0 z-50 shadow-lg shadow-emerald-deep/20">
      {/* Top strip */}
      <div className="bg-emerald-deep text-white/80">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-4 px-4 py-2 text-xs sm:justify-between sm:px-6">
          <p className="hidden items-center gap-2 sm:flex">
            <span className="text-gold-light">✦</span>
            <span className="font-medium tracking-wide">{brand.secondaryTagline}</span>
          </p>
          <p className="hidden items-center gap-1.5 md:flex">
            <Truck className="h-3.5 w-3.5 text-gold" /> Free delivery on orders over {formatPrice(settings.freeDeliveryOver)}
          </p>
          <a href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`} className="flex items-center gap-1.5 whitespace-nowrap hover:text-gold-light">
            <Phone className="h-3.5 w-3.5 text-gold" /> {settings.phone}
          </a>
        </div>
      </div>

      {/* Main header — Deep Emerald Green */}
      <div className="bg-emerald-deep">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-white hover:bg-white/10 lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          <Link to="/" className="flex shrink-0 items-center gap-3" aria-label="Al-Barakah Gadgets — home">
            {/* Official logo, original file, on a white tile so the mark
                stays exactly as supplied on the dark header. */}
            <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-gold/50">
              <img src={logo} alt="Al-Barakah Gadgets logo" width={1254} height={1254} className="h-10 w-10 object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-lg tracking-wide text-white sm:text-xl">
                AL-BARAKAH
              </span>
              <span className="block text-[11px] font-bold uppercase tracking-[0.35em] text-gold-light">
                Gadgets
              </span>
            </span>
          </Link>

          {/* Search (desktop) */}
          <form
            className="mx-auto hidden max-w-xl flex-1 items-center overflow-hidden rounded-full bg-white md:flex"
            onSubmit={submitSearch}
            role="search"
          >
            <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search gadgets, brands and more…"
              className="w-full bg-transparent px-3 py-2.5 text-sm text-ink outline-none placeholder:text-ink/40"
              aria-label="Search products"
            />
            <button type="submit" className="shrink-0 bg-gold px-5 py-2.5 text-sm font-bold text-emerald-deep transition hover:bg-gold-dark hover:text-white">
              Search
            </button>
          </form>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            {/* Account */}
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                aria-label="Account"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((v) => !v)}
                className={`relative rounded-full p-2.5 text-white transition hover:bg-white/10 hover:text-gold-light ${user ? 'text-gold-light' : ''}`}
              >
                <User className="h-5 w-5" />
                {user ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold" /> : null}
              </button>
              {accountOpen ? (
                <div className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl bg-white text-ink shadow-card-hover ring-1 ring-gold/30">
                  {user ? (
                    <div className="p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-gold-dark">Signed in as</p>
                      <p className="mt-1 break-all text-sm font-bold text-emerald-deep">{user.name}</p>
                      <p className="break-all text-xs text-ink/55">{user.email}</p>
                      <Link to="/account" onClick={() => setAccountOpen(false)} className="mt-3 block rounded-lg bg-ivory px-3 py-2 text-sm font-semibold text-emerald-deep hover:bg-gold/10">
                        My Account
                      </Link>
                      {isAdminUser ? (
                        <Link to="/admin" onClick={() => setAccountOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg bg-emerald-forest px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-deep">
                          <ShieldCheck className="h-4 w-4 text-gold" /> Admin Dashboard
                        </Link>
                      ) : null}
                      <Link to="/account/orders" onClick={() => setAccountOpen(false)} className="mt-1 block rounded-lg bg-ivory px-3 py-2 text-sm font-semibold text-emerald-deep hover:bg-gold/10">
                        My Orders
                      </Link>
                      <Link to="/wishlist" onClick={() => setAccountOpen(false)} className="mt-1 block rounded-lg bg-ivory px-3 py-2 text-sm font-semibold text-emerald-deep hover:bg-gold/10">
                        My Wishlist
                      </Link>
                      <button type="button" onClick={async () => { await signOut(); setAccountOpen(false) }} className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-ivory">
                        <LogOut className="h-4 w-4" /> Sign Out
                      </button>
                    </div>
                  ) : (
                    <div className="p-4">
                      <p className="font-display text-lg text-emerald-deep">Welcome</p>
                      <p className="mt-1 text-sm text-ink/60">Sign in to track orders and save items.</p>
                      <button
                        type="button"
                        onClick={() => { setAccountOpen(false); navigate('/login') }}
                        className="mt-4 w-full rounded-full bg-emerald-forest py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep"
                      >
                        Sign In / Create Account
                      </button>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Wishlist */}
            <Link to="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className="relative hidden rounded-full p-2.5 text-white transition hover:bg-white/10 hover:text-gold-light sm:block">
              <Heart className="h-5 w-5" />
              {wishlistCount > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-extrabold text-white ring-2 ring-emerald-deep">
                  {wishlistCount}
                </span>
              ) : null}
            </Link>

            {/* Cart */}
            <button
              type="button"
              onClick={openCart}
              aria-label={`Shopping cart, ${cartCount} items`}
              className="relative rounded-full p-2.5 text-white transition hover:bg-white/10 hover:text-gold-light"
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-extrabold text-white ring-2 ring-emerald-deep">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Desktop nav */}
        <nav className="hidden border-t border-white/10 lg:block" aria-label="Main navigation">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-1 px-4 py-2 sm:px-6">
            <NavLink to="/" className={linkCls} end>Home</NavLink>
            <NavLink to="/shop" className={linkCls}>Shop</NavLink>

            {/* Categories dropdown */}
            <div
              className="relative"
              ref={catRef}
              onMouseEnter={() => setCatOpen(true)}
              onMouseLeave={() => setCatOpen(false)}
            >
              <button
                type="button"
                aria-expanded={catOpen}
                aria-haspopup="true"
                onClick={() => setCatOpen((v) => !v)}
                className={`flex items-center gap-1 px-3.5 py-2.5 text-[13px] font-bold uppercase tracking-[0.14em] transition ${
                  catOpen ? 'text-gold-light' : 'text-white/85 hover:text-gold-light'
                }`}
              >
                Categories
                <ChevronDown className={`h-4 w-4 text-gold transition-transform ${catOpen ? 'rotate-180' : ''}`} />
              </button>
              {catOpen ? (
                <div className="absolute left-1/2 top-11 z-50 w-[26rem] -translate-x-1/2 rounded-2xl border-t-[3px] border-t-gold bg-white p-2 text-ink shadow-card-hover ring-1 ring-gold/30">
                  <div className="grid grid-cols-2 gap-1">
                    {categories.map((c) => {
                      const Icon = resolveIcon(c.icon)
                      return (
                        <Link
                          key={c.id}
                          to={`/shop/category/${c.id}`}
                          onClick={() => setCatOpen(false)}
                          className="flex items-start gap-3 rounded-xl px-3 py-2.5 transition hover:bg-ivory"
                        >
                          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ivory text-emerald-forest ring-1 ring-gold/30">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span>
                            <span className="block text-sm font-bold text-emerald-deep">{c.name}</span>
                            <span className="block text-xs text-ink/55">{c.tagline}</span>
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                  <Link
                    to="/shop"
                    onClick={() => setCatOpen(false)}
                    className="mt-1 block rounded-xl bg-emerald-forest px-4 py-2.5 text-center text-sm font-bold text-white transition hover:bg-emerald-deep"
                  >
                    View All Categories
                  </Link>
                </div>
              ) : null}
            </div>

            <NavLink to="/new-arrivals" className={linkCls}>New Arrivals</NavLink>
            <NavLink to="/best-sellers" className={linkCls}>Best Sellers</NavLink>
            <NavLink to="/offers" className={linkCls}>
              <span className="flex items-center gap-1.5">
                Special Offers
                <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white">Sale</span>
              </span>
            </NavLink>
            <NavLink to="/contact" className={linkCls}>Contact</NavLink>
          </div>
        </nav>

        {/* Mobile nav */}
        {mobileOpen ? (
          <nav className="border-t border-white/10 px-4 pb-5 pt-3 lg:hidden" aria-label="Mobile navigation">
            <form className="mb-3 flex items-center overflow-hidden rounded-full bg-white md:hidden" onSubmit={submitSearch} role="search">
              <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search gadgets…"
                className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                aria-label="Search products"
              />
            </form>
            <div className="flex flex-col">
              {navLinks.map((l) => (
                <NavLink key={l.to} to={l.to} className={mobileLinkCls} end={l.to === '/'} onClick={() => setMobileOpen(false)}>
                  {l.label}
                </NavLink>
              ))}
              <p className="px-4 pb-1 pt-3 text-xs font-bold uppercase tracking-[0.2em] text-gold-light">Categories</p>
              {categories.map((c) => (
                <Link key={c.id} to={`/shop/category/${c.id}`} onClick={() => setMobileOpen(false)} className="rounded-full px-4 py-2 text-sm font-medium text-white/85 hover:bg-white/10">
                  {c.name}
                </Link>
              ))}
              <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="mt-2 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
                <Heart className="h-4 w-4 text-gold" /> Wishlist ({wishlistCount})
              </Link>
            </div>
          </nav>
        ) : null}
      </div>

    </header>
  )
}
