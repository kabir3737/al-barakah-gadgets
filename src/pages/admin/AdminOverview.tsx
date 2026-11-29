import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Banknote, Boxes, Clock, Database, Download, Package, ShoppingBag, Trash2, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice, type Product } from '../../data/products'
import { getCatalogProducts } from '../../lib/catalog'
import {
  bestSellers,
  buildCustomers,
  clearSampleOrders,
  computeStats,
  dailySales,
  dataSourceLabel,
  ensureSampleOrders,
  getCustomers,
  hasSampleOrders,
  monthlySales,
  type AdminCustomer,
} from '../../lib/admin/data'
import {
  fetchAllOrders,
  fetchCustomers,
  fetchProducts,
  getBackendStatus,
  importSampleCatalog,
  resetBackendStatusCache,
  type BackendStatus,
} from '../../lib/supabaseDb'
import { displayStatus, listOrders, paymentLabels, type Order } from '../../lib/orders'
import { useStore } from '../../store/StoreContext'
import { AreaChart, BarChart, HorizontalBars } from '../../components/admin/charts'
import StatusBadge from '../../pages/account/StatusBadge'
import { usePageMeta } from '../../lib/seo'

const cardCls = 'rounded-3xl border border-gold/25 bg-white p-6 shadow-card'

/** Admin dashboard overview — /admin (Step 8: live Supabase data when connected) */
export default function AdminOverview() {
  usePageMeta('Admin Dashboard', 'Al-Barakah Gadgets admin dashboard — revenue, orders, products and customers at a glance.')
  const { showToast } = useStore()
  const [refreshKey, setRefreshKey] = useState(0)
  const [connected, setConnected] = useState(false)
  const [sample, setSample] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<AdminCustomer[]>([])
  const [backend, setBackend] = useState<BackendStatus | null>(null)
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const status = await getBackendStatus()
      if (cancelled) return
      setBackend(status)
      const remote = status.configured && status.tablesReady
      setConnected(remote)
      if (remote) {
        const [remoteOrders, remoteProducts, remoteCustomers] = await Promise.all([
          fetchAllOrders(),
          fetchProducts(true),
          fetchCustomers(),
        ])
        if (cancelled) return
        setOrders(remoteOrders ?? [])
        setProducts(remoteProducts ?? [])
        setCustomers(buildCustomers(remoteCustomers ?? [], remoteOrders ?? []))
        setSample(false)
      } else {
        ensureSampleOrders()
        setSample(hasSampleOrders())
        setOrders(listOrders())
        setProducts(getCatalogProducts())
        setCustomers(getCustomers())
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const stats = useMemo(() => computeStats(orders, products, customers), [orders, products, customers])
  const daily = useMemo(() => dailySales(orders, 14), [orders])
  const monthly = useMemo(() => monthlySales(orders, 6), [orders])
  const trend = useMemo(() => dailySales(orders, 30), [orders])
  const best = useMemo(() => bestSellers(orders, products, 5), [orders, products])
  const recent = orders.slice(0, 5)

  const statCards = [
    { label: 'Total Revenue', value: formatPrice(stats.totalRevenue), icon: Banknote, note: `${stats.paidOrders} paid orders` },
    { label: 'Total Orders', value: String(stats.totalOrders), icon: ShoppingBag, note: `${stats.pendingOrders} pending` },
    { label: 'Total Products', value: String(stats.totalProducts), icon: Package, note: `${products.filter((p) => p.stock === 0).length} out of stock` },
    { label: 'Total Customers', value: String(stats.totalCustomers), icon: Users, note: 'accounts + order customers' },
    { label: 'Pending Orders', value: String(stats.pendingOrders), icon: Clock, note: 'payment pending' },
    { label: 'Low Stock Products', value: String(stats.lowStock.length), icon: AlertTriangle, note: '5 or fewer in stock' },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Admin Dashboard</p>
          <h1 className="mt-1 font-display text-3xl text-emerald-deep">Store Overview</h1>
        </div>
        <span className={`rounded-full px-4 py-2 text-xs font-bold ring-1 ${connected ? 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25' : 'bg-gold/10 text-gold-dark ring-gold/40'}`}>
          {dataSourceLabel(connected)}
        </span>
      </div>

      {sample ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
          <p className="text-sm leading-relaxed text-emerald-deep">
            <strong>Sample data:</strong> the charts and orders below include 24 labelled sample orders so the dashboard can be reviewed before the first real order arrives.
          </p>
          <button
            type="button"
            onClick={() => { clearSampleOrders(); setSample(false); setRefreshKey((k) => k + 1); showToast('Sample orders cleared') }}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear sample data
          </button>
        </div>
      ) : null}

      {/* Supabase backend status — honest about what is and is not connected */}
      <div className={`rounded-2xl border px-5 py-4 ${connected ? 'border-emerald-forest/25 bg-emerald-forest/5' : 'border-gold/40 bg-ivory/60'}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-emerald-forest ring-1 ring-gold/30">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold text-emerald-deep">
                {connected
                  ? 'Supabase backend is connected — this dashboard shows live data.'
                  : 'Supabase backend is not connected — this dashboard shows demo data.'}
              </p>
              {backend && !backend.configured ? (
                <p className="mt-1 text-sm leading-relaxed text-ink/65">
                  To connect it: create a project at supabase.com, copy <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">.env.example</code> to <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">.env</code> and set <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">VITE_SUPABASE_URL</code> + <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">VITE_SUPABASE_ANON_KEY</code>, then run <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">supabase/migrations/001_admin.sql</code> and <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">002_full_backend.sql</code> in Supabase → SQL Editor. Only the anon key is used — never put the service_role key in the frontend.
                </p>
              ) : backend && backend.missing.length > 0 ? (
                <p className="mt-1 text-sm leading-relaxed text-ink/65">
                  Supabase is configured, but these tables are missing — run migration <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">002_full_backend.sql</code> (after 001):{' '}
                  <code className="font-mono text-xs">{backend.missing.join(', ')}</code>
                </p>
              ) : (
                <p className="mt-1 text-sm leading-relaxed text-ink/65">
                  Tables present: {backend?.present.join(', ') ?? '—'}. Orders are created by the secure <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs ring-1 ring-gold/30">place_order()</code> function — stock and totals are checked server-side.
                </p>
              )}
            </div>
          </div>
          {connected ? (
            <button
              type="button"
              disabled={importing}
              onClick={async () => {
                setImporting(true)
                try {
                  const result = await importSampleCatalog()
                  resetBackendStatusCache()
                  setRefreshKey((k) => k + 1)
                  showToast(`Imported ${result.products} products and ${result.categories} categories to Supabase`)
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Import failed — nothing was changed.')
                } finally {
                  setImporting(false)
                }
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-forest px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-deep disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> {importing ? 'Importing…' : 'Import sample catalogue'}
            </button>
          ) : null}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {statCards.map(({ label, value, icon: Icon, note }) => (
          <div key={label} className={cardCls}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ivory text-gold ring-1 ring-gold/30">
              <Icon className="h-5 w-5" />
            </span>
            <p className="mt-3 font-display text-2xl text-emerald-deep sm:text-3xl">{value}</p>
            <p className="text-sm font-bold text-emerald-deep">{label}</p>
            <p className="text-xs text-ink/55">{note}</p>
          </div>
        ))}
      </div>

      {/* Revenue trend */}
      <div className={cardCls}>
        <h2 className="font-display text-xl text-emerald-deep">Revenue Trend — Last 30 Days</h2>
        <p className="text-sm text-ink/55">Daily revenue from all non-cancelled orders.</p>
        <div className="mt-4">
          <AreaChart data={trend.map((d) => ({ label: d.label, value: d.revenue }))} formatValue={(n) => `৳${Math.round(n / 1000)}k`} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className={cardCls}>
          <h2 className="font-display text-xl text-emerald-deep">Daily Sales — Last 14 Days</h2>
          <p className="text-sm text-ink/55">Revenue per day.</p>
          <div className="mt-4">
            <BarChart data={daily.map((d) => ({ label: d.label, value: d.revenue }))} formatValue={(n) => `৳${Math.round(n / 1000)}k`} />
          </div>
        </div>
        <div className={cardCls}>
          <h2 className="font-display text-xl text-emerald-deep">Monthly Sales — Last 6 Months</h2>
          <p className="text-sm text-ink/55">Revenue per month.</p>
          <div className="mt-4">
            <BarChart data={monthly.map((d) => ({ label: d.label, value: d.revenue }))} formatValue={(n) => `৳${Math.round(n / 1000)}k`} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Best sellers */}
        <div className={cardCls}>
          <h2 className="font-display text-xl text-emerald-deep">Best Selling Products</h2>
          <p className="text-sm text-ink/55">By units sold across all orders.</p>
          <div className="mt-5">
            {best.length === 0 ? (
              <p className="text-sm text-ink/55">No sales yet.</p>
            ) : (
              <HorizontalBars
                data={best.map((b) => ({ label: b.name, value: b.qty, sub: `${b.qty} sold • ${formatPrice(b.revenue)} revenue` }))}
                formatValue={(n) => `${n} sold`}
              />
            )}
          </div>
        </div>

        {/* Low stock */}
        <div className={cardCls}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-emerald-deep">Low Stock Alert</h2>
            <Link to="/admin/products" className="text-sm font-bold text-gold-dark hover:underline">Manage →</Link>
          </div>
          {stats.lowStock.length === 0 ? (
            <p className="mt-4 text-sm text-ink/55">All products are well stocked.</p>
          ) : (
            <ul className="mt-4 divide-y divide-gold/15">
              {stats.lowStock.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-emerald-deep">{p.name}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${p.stock === 0 ? 'bg-red-50 text-red-600 ring-red-200' : 'bg-gold/15 text-gold-dark ring-gold/40'}`}>
                    {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent orders */}
      <div className={cardCls}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-emerald-deep">Recent Orders</h2>
          <Link to="/admin/orders" className="text-sm font-bold text-gold-dark hover:underline">View All →</Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-4 text-sm text-ink/55">No orders yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-gold/25 text-xs uppercase tracking-wider text-ink/50">
                  <th className="pb-3 pr-4 font-bold">Order</th>
                  <th className="pb-3 pr-4 font-bold">Customer</th>
                  <th className="pb-3 pr-4 font-bold">Date</th>
                  <th className="pb-3 pr-4 font-bold">Total</th>
                  <th className="pb-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((o) => (
                  <tr key={o.id} className="border-b border-gold/10 last:border-0">
                    <td className="py-3 pr-4">
                      <Link to={`/admin/orders/${o.id}`} className="font-mono font-extrabold text-emerald-deep hover:text-gold-dark">{o.id}</Link>
                      {o.sample ? <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-extrabold text-gold-dark ring-1 ring-gold/40">SAMPLE</span> : null}
                    </td>
                    <td className="py-3 pr-4 text-ink/70">{o.customer.name}</td>
                    <td className="py-3 pr-4 text-ink/70">{new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td>
                    <td className="py-3 pr-4 font-extrabold text-emerald-deep">{formatPrice(o.totals.total)}</td>
                    <td className="py-3"><StatusBadge status={displayStatus(o)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-ink/50">Payment methods in these orders: {recent.map((o) => paymentLabels[o.paymentMethod]).join(', ') || '—'}.</p>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-gold/25 bg-white px-5 py-4 text-sm text-ink/65 shadow-card">
        <Boxes className="h-4 w-4 shrink-0 text-gold" />
        <span>Need to restock? Low-stock products are highlighted on the <Link to="/admin/products" className="font-bold text-gold-dark hover:underline">Products</Link> page.</span>
      </div>
    </div>
  )
}
