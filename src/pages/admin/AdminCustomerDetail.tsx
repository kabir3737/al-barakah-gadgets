import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { formatPrice } from '../../data/products'
import { buildCustomers, getCustomers, type AdminCustomer } from '../../lib/admin/data'
import { fetchAllOrders, fetchCustomers, isRemoteReady } from '../../lib/supabaseDb'
import { displayStatus, ordersForEmail, paymentLabels, type Order } from '../../lib/orders'
import { enrichOrders } from '../../lib/orderEnrich'
import StatusBadge from '../../pages/account/StatusBadge'
import { usePageMeta } from '../../lib/seo'

/** Admin customer detail — /admin/customers/:email (Step 8: live Supabase data when connected) */
export default function AdminCustomerDetail() {
  usePageMeta('Customer Details — Admin', 'Customer details and order history at Al-Barakah Gadgets.')
  const { email } = useParams<{ email: string }>()
  const decoded = email ? decodeURIComponent(email) : ''
  const [customer, setCustomer] = useState<AdminCustomer | undefined>(() =>
    getCustomers().find((c) => c.email.toLowerCase() === decoded.toLowerCase()),
  )
  const [orders, setOrders] = useState<Order[]>(() => (decoded ? ordersForEmail(decoded) : []))

  useEffect(() => {
    if (!decoded) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const [profiles, remoteOrders] = await Promise.all([fetchCustomers(), fetchAllOrders()])
      if (profiles) {
        const found = buildCustomers(profiles, remoteOrders ?? []).find((c) => c.email.toLowerCase() === decoded.toLowerCase())
        if (found) setCustomer(found)
      }
      if (remoteOrders) {
        setOrders(enrichOrders(remoteOrders.filter((o) => (o.customer.email ?? '').toLowerCase() === decoded.toLowerCase())))
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decoded])

  const customerStats = useMemo(
    () => ({ orders: orders.length, totalSpent: orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.totals.total, 0) }),
    [orders],
  )

  if (!customer) {
    return (
      <div className="rounded-3xl border border-gold/25 bg-white p-8 text-center shadow-card">
        <h1 className="font-display text-2xl text-emerald-deep">Customer Not Found</h1>
        <Link to="/admin/customers" className="mt-4 inline-block font-bold text-gold-dark hover:underline">Back to Customers →</Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/customers" className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark hover:underline">
        <ChevronLeft className="h-4 w-4" /> Back to Customers
      </Link>

      <div className="flex flex-wrap items-center gap-4 rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-forest font-display text-2xl text-gold-light">
          {customer.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl text-emerald-deep sm:text-3xl">{customer.name}</h1>
          <p className="mt-1 text-sm text-ink/60">{customer.email} • {customer.phone}</p>
          {customer.createdAt ? (
            <p className="text-sm text-ink/55">Customer since {new Date(customer.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          ) : null}
        </div>
        <div className="flex gap-6">
          <div className="text-center">
            <p className="font-display text-2xl text-emerald-deep">{customerStats.orders}</p>
            <p className="text-xs font-bold text-ink/55">Orders</p>
          </div>
          <div className="text-center">
            <p className="font-display text-2xl text-emerald-deep">{formatPrice(customerStats.totalSpent)}</p>
            <p className="text-xs font-bold text-ink/55">Total Spent</p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
        <h2 className="font-display text-xl text-emerald-deep">Order History</h2>
        {orders.length === 0 ? (
          <p className="mt-4 text-sm text-ink/55">This customer has not placed any orders yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-gold/25 text-xs uppercase tracking-wider text-ink/50">
                  <th className="pb-3 pr-4 font-bold">Order</th>
                  <th className="pb-3 pr-4 font-bold">Date</th>
                  <th className="pb-3 pr-4 font-bold">Total</th>
                  <th className="pb-3 pr-4 font-bold">Payment</th>
                  <th className="pb-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-gold/10 last:border-0">
                    <td className="py-3 pr-4">
                      <Link to={`/admin/orders/${o.id}`} className="font-mono font-extrabold text-emerald-deep hover:text-gold-dark">{o.id}</Link>
                      {o.sample ? <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-extrabold text-gold-dark ring-1 ring-gold/40">SAMPLE</span> : null}
                    </td>
                    <td className="py-3 pr-4 text-ink/70">{new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="py-3 pr-4 font-extrabold text-emerald-deep">{formatPrice(o.totals.total)}</td>
                    <td className="py-3 pr-4 text-ink/70">{paymentLabels[o.paymentMethod]}</td>
                    <td className="py-3"><StatusBadge status={displayStatus(o)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
