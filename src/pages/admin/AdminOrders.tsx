import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../data/products'
import { displayStatus, listOrders, paymentLabels, type DisplayStatus, type Order } from '../../lib/orders'
import { fetchAllOrders, isRemoteReady } from '../../lib/supabaseDb'
import StatusBadge from '../../pages/account/StatusBadge'
import { usePageMeta } from '../../lib/seo'

const statusFilter: Array<{ value: 'All' | DisplayStatus; label: string }> = [
  { value: 'All', label: 'All Orders' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Confirmed', label: 'Confirmed' },
  { value: 'Processing', label: 'Processing' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Delivered', label: 'Delivered' },
  { value: 'Cancelled', label: 'Cancelled' },
]

/** Admin order list — /admin/orders (Step 8: live Supabase orders when connected) */
export default function AdminOrders() {
  usePageMeta('Orders — Admin', 'Manage all customer orders at Al-Barakah Gadgets.')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'All' | DisplayStatus>('All')
  const [method, setMethod] = useState('All')
  const [orders, setOrders] = useState<Order[]>(() => listOrders())

  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchAllOrders()
      if (remote) setOrders(remote)
    })()
  }, [])

  const filtered = orders.filter((o) => {
    if (status !== 'All' && displayStatus(o) !== status) return false
    if (method !== 'All' && o.paymentMethod !== method) return false
    if (query) {
      const q = query.toLowerCase()
      return o.id.toLowerCase().includes(q) || o.customer.name.toLowerCase().includes(q) || (o.customer.email ?? '').toLowerCase().includes(q) || o.customer.phone.includes(q)
    }
    return true
  })

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Order Management</p>
        <h1 className="mt-1 font-display text-3xl text-emerald-deep">Orders</h1>
        <p className="mt-1 text-sm text-ink/60">{orders.length} orders in the order book.</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="flex flex-1 items-center overflow-hidden rounded-full border border-emerald-deep/15 bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
          <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order number, customer, email or phone…"
            aria-label="Search orders"
            className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-ink/40"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as 'All' | DisplayStatus)} className="rounded-full border border-emerald-deep/15 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-deep outline-none focus:border-gold" aria-label="Filter by status">
          {statusFilter.map((s) => (<option key={s.value} value={s.value}>{s.label}</option>))}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-full border border-emerald-deep/15 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-deep outline-none focus:border-gold" aria-label="Filter by payment method">
          <option value="All">All Payments</option>
          <option value="cod">Cash on Delivery</option>
          <option value="bkash">bKash</option>
          <option value="nagad">Nagad</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-gold/25 bg-white shadow-card">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-ivory/60 text-xs uppercase tracking-wider text-ink/50">
              <th className="px-5 py-3.5 font-bold">Order</th>
              <th className="px-3 py-3.5 font-bold">Customer</th>
              <th className="px-3 py-3.5 font-bold">Date</th>
              <th className="px-3 py-3.5 font-bold">Total</th>
              <th className="px-3 py-3.5 font-bold">Payment</th>
              <th className="px-5 py-3.5 font-bold">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((o) => (
              <tr key={o.id} className="border-b border-gold/10 last:border-0">
                <td className="px-5 py-3">
                  <Link to={`/admin/orders/${o.id}`} className="font-mono font-extrabold text-emerald-deep hover:text-gold-dark">{o.id}</Link>
                  {o.sample ? <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-extrabold text-gold-dark ring-1 ring-gold/40">SAMPLE</span> : null}
                  <span className="block text-xs text-ink/50">{o.items.length} {o.items.length === 1 ? 'item' : 'items'}</span>
                </td>
                <td className="px-3 py-3">
                  <span className="block font-bold text-emerald-deep">{o.customer.name}</span>
                  <span className="block text-xs text-ink/55">{o.customer.phone}</span>
                </td>
                <td className="px-3 py-3 text-ink/70">{new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td className="px-3 py-3 font-extrabold text-emerald-deep">{formatPrice(o.totals.total)}</td>
                <td className="px-3 py-3 text-ink/70">
                  {paymentLabels[o.paymentMethod]}
                  <span className={`block text-xs font-bold ${o.paymentStatus === 'Paid' ? 'text-emerald-forest' : o.paymentStatus === 'Refunded' ? 'text-red-600' : 'text-gold-dark'}`}>
                    {o.paymentStatus ?? 'Unpaid'}
                  </span>
                </td>
                <td className="px-5 py-3"><StatusBadge status={displayStatus(o)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink/55">No orders match your filters.</p>
        ) : null}
      </div>
    </div>
  )
}
