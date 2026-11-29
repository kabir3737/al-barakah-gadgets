import { useEffect, useState } from 'react'
import { Package } from 'lucide-react'
import { Link } from 'react-router-dom'
import { displayStatus, ordersForEmail, paymentLabels, type Order } from '../../lib/orders'
import { enrichOrders } from '../../lib/orderEnrich'
import { fetchOrdersByEmail, isRemoteReady } from '../../lib/supabaseDb'
import { formatPrice } from '../../data/products'
import { useStore } from '../../store/StoreContext'
import StatusBadge from './StatusBadge'
import { usePageMeta } from '../../lib/seo'

/** My Orders — order history table (own orders only; live from Supabase when connected). */
export default function AccountOrders() {
  usePageMeta('My Orders', 'Your order history at Al-Barakah Gadgets — status, totals and delivery tracking.')
  const { user } = useStore()
  const [orders, setOrders] = useState<Order[]>(() => (user ? ordersForEmail(user.email) : []))

  useEffect(() => {
    if (!user) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchOrdersByEmail(user.email)
      if (remote) setOrders(enrichOrders(remote))
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email])

  return (
    <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl text-emerald-deep">My Orders</h2>
      <p className="mt-1 text-sm text-ink/60">Every order you placed with this account.</p>

      {orders.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl bg-ivory px-5 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
            <Package className="h-7 w-7" />
          </span>
          <p className="font-bold text-emerald-deep">No orders yet</p>
          <p className="text-sm text-ink/60">Orders you place while signed in will show up here.</p>
          <Link to="/shop" className="mt-2 rounded-full bg-emerald-forest px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-gold/25 text-xs uppercase tracking-wider text-ink/50">
                <th className="pb-3 pr-4 font-bold">Order Number</th>
                <th className="pb-3 pr-4 font-bold">Order Date</th>
                <th className="pb-3 pr-4 font-bold">Total Amount</th>
                <th className="pb-3 pr-4 font-bold">Payment Method</th>
                <th className="pb-3 font-bold">Order Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-gold/10 last:border-0">
                  <td className="py-4 pr-4">
                    <Link to={`/account/orders/${o.id}`} className="font-mono font-extrabold text-emerald-deep hover:text-gold-dark">
                      {o.id}
                    </Link>
                    <span className="block text-xs text-ink/50">{o.items.length} {o.items.length === 1 ? 'item' : 'items'}</span>
                  </td>
                  <td className="py-4 pr-4 text-ink/70">
                    {new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="py-4 pr-4 font-extrabold text-emerald-deep">{formatPrice(o.totals.total)}</td>
                  <td className="py-4 pr-4 text-ink/70">{paymentLabels[o.paymentMethod]}</td>
                  <td className="py-4"><StatusBadge status={displayStatus(o)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
