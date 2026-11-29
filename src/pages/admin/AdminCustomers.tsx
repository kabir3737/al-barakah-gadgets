import { useEffect, useState } from 'react'
import { Search, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../data/products'
import { buildCustomers, getCustomers, type AdminCustomer } from '../../lib/admin/data'
import { fetchAllOrders, fetchCustomers, isRemoteReady } from '../../lib/supabaseDb'
import { usePageMeta } from '../../lib/seo'

/** Admin customer list — /admin/customers (Step 8: live Supabase profiles when connected) */
export default function AdminCustomers() {
  usePageMeta('Customers — Admin', 'Customer list and order history at Al-Barakah Gadgets.')
  const [query, setQuery] = useState('')
  const [customers, setCustomers] = useState<AdminCustomer[]>(() => getCustomers())

  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const [profiles, orders] = await Promise.all([fetchCustomers(), fetchAllOrders()])
      if (profiles) setCustomers(buildCustomers(profiles, orders ?? []))
    })()
  }, [])

  const filtered = customers.filter((c) => {
    if (!query) return true
    const q = query.toLowerCase()
    return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.includes(q)
  })

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Customer Management</p>
        <h1 className="mt-1 font-display text-3xl text-emerald-deep">Customers</h1>
        <p className="mt-1 text-sm text-ink/60">{customers.length} customers — registered accounts and order customers.</p>
      </div>

      <div className="flex items-center overflow-hidden rounded-full border border-emerald-deep/15 bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
        <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, email or phone…"
          aria-label="Search customers"
          className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-ink/40"
        />
      </div>

      <div className="overflow-x-auto rounded-3xl border border-gold/25 bg-white shadow-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-ivory/60 text-xs uppercase tracking-wider text-ink/50">
              <th className="px-5 py-3.5 font-bold">Customer</th>
              <th className="px-3 py-3.5 font-bold">Phone</th>
              <th className="px-3 py-3.5 font-bold">Orders</th>
              <th className="px-3 py-3.5 font-bold">Total Spent</th>
              <th className="px-5 py-3.5 font-bold">Source</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id} className="border-b border-gold/10 last:border-0">
                <td className="px-5 py-3">
                  <Link to={`/admin/customers/${encodeURIComponent(c.email)}`} className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-forest text-gold-light">
                      {c.name ? <span className="font-display text-base">{c.name.charAt(0).toUpperCase()}</span> : <User className="h-4 w-4" />}
                    </span>
                    <span>
                      <span className="block font-bold text-emerald-deep hover:text-gold-dark">{c.name}</span>
                      <span className="block text-xs text-ink/55">{c.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-3 text-ink/70">{c.phone}</td>
                <td className="px-3 py-3 font-bold text-emerald-deep">{c.orders}</td>
                <td className="px-3 py-3 font-extrabold text-emerald-deep">{formatPrice(c.totalSpent)}</td>
                <td className="px-5 py-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${c.source === 'account' ? 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25' : 'bg-ivory text-ink/60 ring-gold/30'}`}>
                    {c.source === 'account' ? 'Registered' : 'Order only'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink/55">No customers match your search.</p>
        ) : null}
      </div>
    </div>
  )
}
