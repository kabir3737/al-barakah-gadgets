import { useEffect, useState } from 'react'
import { ArrowRight, Heart, MapPin, Package, ShoppingBag, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listAddresses } from '../../lib/addresses'
import { displayStatus, ordersForEmail, type Order } from '../../lib/orders'
import { enrichOrders } from '../../lib/orderEnrich'
import { fetchAddresses, fetchOrdersByEmail, isRemoteReady } from '../../lib/supabaseDb'
import { formatPrice } from '../../data/products'
import { useStore } from '../../store/StoreContext'
import StatusBadge from './StatusBadge'
import { usePageMeta } from '../../lib/seo'

/** Account dashboard home — /account (live orders + addresses from Supabase when connected) */
export default function AccountOverview() {
  usePageMeta('My Account', 'Your Al-Barakah Gadgets account — orders, profile, addresses and wishlist.')
  const { user, wishlistCount } = useStore()
  const [orders, setOrders] = useState<Order[]>(() => (user ? ordersForEmail(user.email) : []))
  const [addressCount, setAddressCount] = useState(() => (user ? listAddresses(user.id).length : 0))

  useEffect(() => {
    if (!user) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchOrdersByEmail(user.email)
      if (remote) setOrders(enrichOrders(remote))
      const remoteAddresses = await fetchAddresses(user.id)
      if (remoteAddresses) setAddressCount(remoteAddresses.length)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email])

  const delivered = orders.filter((o) => displayStatus(o) === 'Delivered').length
  const recent = orders.slice(0, 3)

  const stats = [
    { label: 'Total Orders', value: orders.length, icon: Package },
    { label: 'Delivered', value: delivered, icon: Truck },
    { label: 'Wishlist Items', value: wishlistCount, icon: Heart },
    { label: 'Saved Addresses', value: addressCount, icon: MapPin },
  ]

  return (
    <div className="space-y-6">
      <div className="pattern-geometric rounded-3xl bg-emerald-deep p-7 text-white shadow-card ring-1 ring-gold/30 sm:p-8">
        <p className="text-xs font-extrabold uppercase tracking-[0.25em] text-gold-light">Al-Barakah Gadgets</p>
        <h2 className="mt-2 font-display text-2xl sm:text-3xl">Welcome back, {user?.name.split(' ')[0]}</h2>
        <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-white/75">
          Track your orders, manage your addresses and keep your wishlist in one place.
        </p>
        <Link to="/shop" className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-bold text-emerald-deep transition hover:bg-gold-dark hover:text-white">
          <ShoppingBag className="h-4 w-4" /> Continue Shopping <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-3xl border border-gold/25 bg-white p-5 shadow-card">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ivory text-gold ring-1 ring-gold/30">
              <Icon className="h-5 w-5" />
            </span>
            <p className="mt-3 font-display text-3xl text-emerald-deep">{value}</p>
            <p className="text-sm font-semibold text-ink/55">{label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-7">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl text-emerald-deep">Recent Orders</h3>
          <Link to="/account/orders" className="text-sm font-bold text-gold-dark hover:underline">View All →</Link>
        </div>
        {recent.length === 0 ? (
          <div className="mt-5 rounded-2xl bg-ivory px-5 py-8 text-center">
            <p className="font-bold text-emerald-deep">No orders yet</p>
            <p className="mt-1 text-sm text-ink/60">Your orders will appear here once you place one.</p>
            <Link to="/shop" className="mt-4 inline-block rounded-full bg-emerald-forest px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep">
              Browse Products
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-gold/15">
            {recent.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0">
                <Link to={`/account/orders/${o.id}`} className="font-mono text-sm font-extrabold text-emerald-deep hover:text-gold-dark">
                  {o.id}
                </Link>
                <span className="text-sm text-ink/55">
                  {new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
                <span className="ml-auto font-extrabold text-emerald-deep">{formatPrice(o.totals.total)}</span>
                <StatusBadge status={displayStatus(o)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { to: '/account/orders', title: 'Order Tracking', text: 'See where your delivery is right now.' },
          { to: '/account/addresses', title: 'Saved Addresses', text: 'Add or change your delivery addresses.' },
          { to: '/account/wishlist', title: 'My Wishlist', text: 'Items you saved for later.' },
        ].map((card) => (
          <Link key={card.to} to={card.to} className="rounded-3xl border border-gold/25 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-gold/60">
            <p className="font-bold text-emerald-deep">{card.title}</p>
            <p className="mt-1 text-sm text-ink/60">{card.text}</p>
            <span className="mt-3 inline-block text-sm font-bold text-gold-dark">Open →</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
