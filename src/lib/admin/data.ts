/**
 * Admin data layer (Steps 7–8).
 *
 * Two backends, one API:
 *  - Supabase (when configured AND the migration tables exist): real
 *    rows in `products`, `orders`, `profiles`, `coupons`, `banners`,
 *    `categories`, `reviews`, `store_settings` (see
 *    supabase/migrations/001_admin.sql + 002_full_backend.sql). RLS
 *    enforces admin-only writes server-side — the frontend role check
 *    is only for display. Writes go to Supabase FIRST and throw on
 *    failure; they are never silently saved locally instead.
 *  - Demo mode (no Supabase): everything below in localStorage, with
 *    the admin's changes layered over the sample catalogue so the
 *    shop shows them immediately.
 *
 * Every mutation re-checks the admin role first (roles.ts).
 */
import { products as sampleProducts, type Category, type Product } from '../../data/products'
import { computeTotals } from '../cartTotals'
import { listOrders, updateOrder, type Order, type PaymentMethod } from '../orders'
import { listDemoUsers } from '../auth'
import { isAdmin } from './roles'
import {
  cancelOrderRpc,
  deleteBannerRow,
  deleteCategoryRow,
  deleteCouponRow,
  deleteProductRow,
  isRemoteReady,
  setReviewVisible,
  upsertBannerRow,
  upsertCategoryRow,
  upsertCouponRow,
  upsertProductRow,
  updateOrderRow,
} from '../supabaseDb'
import type { AuthUser } from '../auth'

/* ------------------------------------------------------------------ */
/* Storage helpers                                                    */
/* ------------------------------------------------------------------ */

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* ignore */
  }
}

function notifyCatalog(): void {
  window.dispatchEvent(new Event('abg-catalog-change'))
}

/* ------------------------------------------------------------------ */
/* Data source                                                        */
/* ------------------------------------------------------------------ */

/** True only when Supabase is configured and all backend tables answer. */
export async function probeSupabase(): Promise<boolean> {
  return isRemoteReady()
}

export const dataSourceLabel = (connected: boolean): string =>
  connected ? 'Connected to Supabase — live data' : 'Demo data — connect Supabase for live data'

/* ------------------------------------------------------------------ */
/* Products overlay (admin edits layer over the sample catalogue)     */
/* ------------------------------------------------------------------ */

const ADMIN_PRODUCTS_KEY = 'abg-admin-products'
const DELETED_PRODUCTS_KEY = 'abg-admin-deleted-products'

export function readAdminProducts(): Product[] {
  return read<Product[]>(ADMIN_PRODUCTS_KEY, [])
}

export function readDeletedProductIds(): string[] {
  return read<string[]>(DELETED_PRODUCTS_KEY, [])
}

export async function saveAdminProduct(user: AuthUser | null, product: Product): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    // Real backend: write to Supabase; a failure throws and is shown,
    // never silently saved locally instead.
    await upsertProductRow(product)
    notifyCatalog()
    return
  }
  const list = readAdminProducts()
  const i = list.findIndex((p) => p.id === product.id)
  if (i >= 0) list[i] = product
  else list.push(product)
  write(ADMIN_PRODUCTS_KEY, list)
  notifyCatalog()
}

export async function deleteAdminProduct(user: AuthUser | null, id: string): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    // Soft-deactivate in Supabase (keeps order history intact).
    await deleteProductRow(id)
    notifyCatalog()
    return
  }
  write(ADMIN_PRODUCTS_KEY, readAdminProducts().filter((p) => p.id !== id))
  const deleted = readDeletedProductIds()
  if (!deleted.includes(id)) write(DELETED_PRODUCTS_KEY, [...deleted, id])
  notifyCatalog()
}

export function newProductId(): string {
  return `admin-${Date.now().toString(36)}`
}

/* ------------------------------------------------------------------ */
/* Categories overlay                                                 */
/* ------------------------------------------------------------------ */

const ADMIN_CATEGORIES_KEY = 'abg-admin-categories'
const DELETED_CATEGORIES_KEY = 'abg-admin-deleted-categories'

export function readAdminCategories(): Category[] {
  return read<Category[]>(ADMIN_CATEGORIES_KEY, [])
}

export function readDeletedCategoryIds(): string[] {
  return read<string[]>(DELETED_CATEGORIES_KEY, [])
}

export async function saveAdminCategory(user: AuthUser | null, category: Category): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await upsertCategoryRow(category)
    notifyCatalog()
    return
  }
  const list = readAdminCategories()
  const i = list.findIndex((c) => c.id === category.id)
  if (i >= 0) list[i] = category
  else list.push(category)
  write(ADMIN_CATEGORIES_KEY, list)
  notifyCatalog()
}

export async function deleteAdminCategory(user: AuthUser | null, id: string): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await deleteCategoryRow(id)
    notifyCatalog()
    return
  }
  write(ADMIN_CATEGORIES_KEY, readAdminCategories().filter((c) => c.id !== id))
  const deleted = readDeletedCategoryIds()
  if (!deleted.includes(id)) write(DELETED_CATEGORIES_KEY, [...deleted, id])
  notifyCatalog()
}

export function newCategoryId(): string {
  return `cat-${Date.now().toString(36)}`
}

/* ------------------------------------------------------------------ */
/* Coupons                                                            */
/* ------------------------------------------------------------------ */

export interface Coupon {
  id: string
  code: string
  type: 'percent' | 'fixed'
  value: number // % or ৳
  minOrder: number // ৳, 0 = no minimum
  expiresAt: string | null // ISO date or null (no expiry)
  active: boolean
  usageCount: number
}

const COUPONS_KEY = 'abg-coupons'

export function readCoupons(): Coupon[] {
  return read<Coupon[]>(COUPONS_KEY, [])
}

export async function saveCoupon(user: AuthUser | null, coupon: Coupon): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await upsertCouponRow(coupon)
    return
  }
  const list = readCoupons()
  const i = list.findIndex((c) => c.id === coupon.id)
  if (i >= 0) list[i] = coupon
  else list.push(coupon)
  write(COUPONS_KEY, list)
}

export async function deleteCoupon(user: AuthUser | null, id: string): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await deleteCouponRow(id)
    return
  }
  write(COUPONS_KEY, readCoupons().filter((c) => c.id !== id))
}

export function newCouponId(): string {
  return `cpn-${Date.now().toString(36)}`
}

/* ------------------------------------------------------------------ */
/* Promo banners (homepage)                                           */
/* ------------------------------------------------------------------ */

export interface PromoBanner {
  id: string
  eyebrow: string
  title: string
  highlight: string
  subtitle: string
  ctaText: string
  ctaLink: string
  image?: string
  showCountdown: boolean
  active: boolean
  sortOrder: number
}

const BANNERS_KEY = 'abg-banners'

export const defaultBanner: PromoBanner = {
  id: 'default-year-end',
  eyebrow: 'Year-End Sale',
  title: 'Up to 30% Off',
  highlight: 'Premium Gadgets',
  subtitle: 'Headphones, smartwatches, chargers and more — at our best prices of the year. When the timer ends, so do the offers.',
  ctaText: 'Shop the Sale',
  ctaLink: '/offers',
  image: './assets/promo-flatlay.jpg',
  showCountdown: true,
  active: true,
  sortOrder: 0,
}

export function readBanners(): PromoBanner[] {
  const list = read<PromoBanner[]>(BANNERS_KEY, [])
  return list.length > 0 ? list : [defaultBanner]
}

export function getActiveBanner(): PromoBanner {
  const active = readBanners().filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder)
  return active[0] ?? defaultBanner
}

export async function saveBanner(user: AuthUser | null, banner: PromoBanner): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await upsertBannerRow(banner)
    return
  }
  const list = readBanners()
  const i = list.findIndex((b) => b.id === banner.id)
  if (i >= 0) list[i] = banner
  else list.push(banner)
  write(BANNERS_KEY, list)
}

export async function deleteBanner(user: AuthUser | null, id: string): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await deleteBannerRow(id)
    return
  }
  write(BANNERS_KEY, readBanners().filter((b) => b.id !== id))
}

export function newBannerId(): string {
  return `bnr-${Date.now().toString(36)}`
}

/* ------------------------------------------------------------------ */
/* Reviews (hide / show sample reviews)                               */
/* ------------------------------------------------------------------ */

const HIDDEN_REVIEWS_KEY = 'abg-hidden-reviews'

export function readHiddenReviews(): string[] {
  return read<string[]>(HIDDEN_REVIEWS_KEY, [])
}

export function isReviewHidden(reviewId: string): boolean {
  return readHiddenReviews().includes(reviewId)
}

export async function setReviewHidden(user: AuthUser | null, reviewId: string, hidden: boolean): Promise<void> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    // Remote reviews are rows in the reviews table (real ids, not
    // generated sample ids like "p4-2").
    await setReviewVisible(reviewId, !hidden)
    return
  }
  const list = readHiddenReviews()
  write(
    HIDDEN_REVIEWS_KEY,
    hidden ? [...new Set([...list, reviewId])] : list.filter((id) => id !== reviewId),
  )
}

/* ------------------------------------------------------------------ */
/* Customers                                                          */
/* ------------------------------------------------------------------ */

export interface AdminCustomer {
  id: string
  name: string
  email: string
  phone: string
  createdAt?: string
  orders: number
  totalSpent: number
  source: 'account' | 'order'
}

export function getCustomers(): AdminCustomer[] {
  const accounts = listDemoUsers().map((u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, createdAt: u.createdAt }))
  return buildCustomers(accounts, listOrders())
}

/** Shared customer aggregation: registered accounts + order customers, by email. */
export function buildCustomers(
  accounts: Array<{ id: string; name: string; email: string; phone: string; createdAt?: string }>,
  ordersList: Order[],
): AdminCustomer[] {
  const byEmail = new Map<string, AdminCustomer>()
  for (const u of accounts) {
    byEmail.set(u.email.toLowerCase(), {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      createdAt: u.createdAt,
      orders: 0,
      totalSpent: 0,
      source: 'account',
    })
  }
  for (const o of ordersList) {
    if (o.status === 'Cancelled') continue
    const email = (o.customer.email ?? '').trim().toLowerCase()
    if (!email) continue
    const existing = byEmail.get(email)
    if (existing) {
      existing.orders += 1
      existing.totalSpent += o.totals.total
    } else {
      byEmail.set(email, {
        id: `order-${email}`,
        name: o.customer.name,
        email: o.customer.email ?? email,
        phone: o.customer.phone,
        orders: 1,
        totalSpent: o.totals.total,
        source: 'order',
      })
    }
  }
  return [...byEmail.values()].sort((a, b) => b.totalSpent - a.totalSpent)
}

/* ------------------------------------------------------------------ */
/* Sample orders (labelled demo data, so charts have something to     */
/* show before the first real order arrives)                          */
/* ------------------------------------------------------------------ */

const SAMPLE_FLAG_KEY = 'abg-sample-seeded'

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const sampleCustomers = [
  { name: 'Tanvir Hasan', email: 'tanvir.hasan@example.com', phone: '01712345678', division: 'Dhaka', district: 'Dhaka', area: 'Dhanmondi' },
  { name: 'Nusrat Jahan', email: 'nusrat.jahan@example.com', phone: '01823456789', division: 'Chattogram', district: 'Chattogram', area: 'Agrabad' },
  { name: 'Rahim Uddin', email: 'rahim.uddin@example.com', phone: '01934567890', division: 'Sylhet', district: 'Sylhet', area: 'Zindabazar' },
  { name: 'Fatema Akter', email: 'fatema.akter@example.com', phone: '01645678901', division: 'Khulna', district: 'Khulna', area: 'Sonadanga' },
  { name: 'Arif Hossain', email: 'arif.hossain@example.com', phone: '01556789012', division: 'Rajshahi', district: 'Rajshahi', area: 'Shaheb Bazar' },
  { name: 'Shakila Begum', email: 'shakila.begum@example.com', phone: '01367890123', division: 'Barishal', district: 'Barishal', area: 'Nathullabad' },
  { name: 'Mehedi Islam', email: 'mehedi.islam@example.com', phone: '01778901234', division: 'Rangpur', district: 'Rangpur', area: 'Jahaj Company' },
  { name: 'Tania Rahman', email: 'tania.rahman@example.com', phone: '01889012345', division: 'Mymensingh', district: 'Mymensingh', area: 'Ganginarpar' },
  { name: 'Sakib Ahmed', email: 'sakib.ahmed@example.com', phone: '01990123456', division: 'Dhaka', district: 'Gazipur', area: 'Tongi' },
  { name: 'Mitu Sultana', email: 'mitu.sultana@example.com', phone: '01601234567', division: 'Dhaka', district: 'Narayanganj', area: 'Chashara' },
]

export function hasSampleOrders(): boolean {
  return listOrders().some((o) => o.sample)
}

/** Seeds 24 labelled sample orders across the last 30 days — only when the order book is empty. */
export function ensureSampleOrders(): boolean {
  try {
    if (localStorage.getItem(SAMPLE_FLAG_KEY)) return false
    if (listOrders().length > 0) return false
  } catch {
    return false
  }
  const rand = mulberry32(20261128)
  const methods: PaymentMethod[] = ['cod', 'cod', 'bkash', 'bkash', 'nagad']
  const perDaySeq = new Map<string, number>()
  const orders: Order[] = []
  for (let i = 0; i < 24; i++) {
    const daysAgo = Math.floor(rand() * 30)
    const placed = new Date()
    placed.setDate(placed.getDate() - daysAgo)
    placed.setHours(10 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0)
    const ymd = `${placed.getFullYear()}${String(placed.getMonth() + 1).padStart(2, '0')}${String(placed.getDate()).padStart(2, '0')}`
    const seq = (perDaySeq.get(ymd) ?? 0) + 1
    perDaySeq.set(ymd, seq)
    const id = `ABG-${ymd}-${String(seq).padStart(4, '0')}`
    const customer = sampleCustomers[Math.floor(rand() * sampleCustomers.length)]
    const itemCount = 1 + Math.floor(rand() * 3)
    const used = new Set<number>()
    const items = Array.from({ length: itemCount }, () => {
      let idx = Math.floor(rand() * sampleProducts.length)
      while (used.has(idx)) idx = Math.floor(rand() * sampleProducts.length)
      used.add(idx)
      const p = sampleProducts[idx]
      return { productId: p.id, qty: rand() < 0.25 ? 2 : 1 }
    })
    const totals = computeTotals(items)
    const method = methods[Math.floor(rand() * methods.length)]
    let status: Order['status'] = 'Confirmed'
    if (i === 5) status = 'Cancelled'
    else if (daysAgo > 21) status = 'Delivered'
    else if (daysAgo > 14) status = rand() < 0.5 ? 'Shipped' : 'Delivered'
    else if (daysAgo > 7) status = rand() < 0.5 ? 'Processing' : 'Shipped'
    else if (daysAgo > 2) status = rand() < 0.5 ? 'Confirmed' : 'Processing'
    else status = rand() < 0.5 ? 'Payment Pending' : 'Confirmed'
    const delivered = status === 'Delivered'
    const paymentStatus: Order['paymentStatus'] =
      status === 'Cancelled' ? 'Refunded' : delivered || method !== 'cod' ? 'Paid' : 'Unpaid'
    orders.push({
      id,
      placedAt: placed.toISOString(),
      items: items.map((it) => {
        const p = sampleProducts.find((x) => x.id === it.productId) as Product
        return { productId: p.id, name: p.name, brand: p.brand, category: p.category, price: p.price, qty: it.qty, image: p.image }
      }),
      customer: { name: customer.name, phone: customer.phone, email: customer.email },
      delivery: { division: customer.division, district: customer.district, area: customer.area, address: `${Math.floor(1 + rand() * 120)}, Road ${Math.floor(1 + rand() * 20)}` },
      paymentMethod: method,
      status,
      paymentStatus,
      trackingNumber: (status === 'Shipped' || status === 'Delivered') ? `SX-${100000 + i * 137}` : undefined,
      sample: true,
      totals,
    })
  }
  try {
    localStorage.setItem('abg-orders', JSON.stringify(orders))
    localStorage.setItem(SAMPLE_FLAG_KEY, 'seeded')
  } catch {
    /* ignore */
  }
  return true
}

/** Removes the labelled sample orders (real orders are untouched). */
export function clearSampleOrders(): void {
  try {
    localStorage.setItem(
      'abg-orders',
      JSON.stringify(listOrders().filter((o) => !o.sample)),
    )
    localStorage.setItem(SAMPLE_FLAG_KEY, 'cleared')
  } catch {
    /* ignore */
  }
}

/** Admin order update — role-checked. Remote: writes to Supabase and re-reads the order. */
export async function updateOrderAdmin(user: AuthUser | null, id: string, patch: Partial<Order>): Promise<Order | undefined> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await updateOrderRow(id, {
      status: patch.status,
      paymentStatus: patch.paymentStatus,
      trackingNumber: patch.trackingNumber,
    })
    const { fetchAllOrders } = await import('../supabaseDb')
    return (await fetchAllOrders())?.find((o) => o.id === id)
  }
  return updateOrder(id, patch)
}

/** Admin cancel — remote: cancel_order() restores stock server-side. Local: restores stock here. */
export async function cancelOrderAdmin(user: AuthUser | null, id: string): Promise<Order | undefined> {
  if (!(await isAdmin(user))) throw new Error('Not authorized — admin access required.')
  if (await isRemoteReady()) {
    await cancelOrderRpc(id)
    const { fetchAllOrders } = await import('../supabaseDb')
    return (await fetchAllOrders())?.find((o) => o.id === id)
  }
  const order = listOrders().find((o) => o.id === id)
  if (order && order.status !== 'Cancelled') restoreStock(order.items)
  return updateOrder(id, { status: 'Cancelled', paymentStatus: order?.paymentStatus === 'Paid' ? 'Refunded' : order?.paymentStatus })
}

/** Demo-mode inventory: decrement stock in the admin overlay after a local order. */
export function decrementStock(items: Array<{ productId: string; qty: number }>): void {
  const list = readAdminProducts()
  for (const item of items) {
    const current = list.find((p) => p.id === item.productId)
    const base = current ?? sampleProducts.find((p) => p.id === item.productId)
    if (!base) continue
    const updated: Product = { ...base, stock: Math.max(0, base.stock - item.qty), sold: base.sold + item.qty }
    const i = list.findIndex((p) => p.id === item.productId)
    if (i >= 0) list[i] = updated
    else list.push(updated)
  }
  write(ADMIN_PRODUCTS_KEY, list)
  notifyCatalog()
}

/** Demo-mode inventory: restore stock after a local cancellation. */
export function restoreStock(items: Array<{ productId: string; qty: number }>): void {
  const list = readAdminProducts()
  for (const item of items) {
    const current = list.find((p) => p.id === item.productId)
    const base = current ?? sampleProducts.find((p) => p.id === item.productId)
    if (!base) continue
    const updated: Product = { ...base, stock: base.stock + item.qty, sold: Math.max(0, base.sold - item.qty) }
    const i = list.findIndex((p) => p.id === item.productId)
    if (i >= 0) list[i] = updated
    else list.push(updated)
  }
  write(ADMIN_PRODUCTS_KEY, list)
  notifyCatalog()
}

/* ------------------------------------------------------------------ */
/* Analytics                                                          */
/* ------------------------------------------------------------------ */

export interface DashboardStats {
  totalRevenue: number
  totalOrders: number
  totalProducts: number
  totalCustomers: number
  pendingOrders: number
  lowStock: Product[]
  paidOrders: number
}

export function computeStats(orders: Order[], productsList: Product[], customers: AdminCustomer[]): DashboardStats {
  const live = orders.filter((o) => o.status !== 'Cancelled')
  return {
    totalRevenue: live.reduce((s, o) => s + o.totals.total, 0),
    totalOrders: orders.length,
    totalProducts: productsList.length,
    totalCustomers: customers.length,
    pendingOrders: orders.filter((o) => o.status === 'Payment Pending').length,
    lowStock: [...productsList].filter((p) => p.stock <= 5).sort((a, b) => a.stock - b.stock),
    paidOrders: orders.filter((o) => o.paymentStatus === 'Paid').length,
  }
}

export interface DayPoint {
  label: string
  revenue: number
  orders: number
}

export function dailySales(orders: Order[], days = 14): DayPoint[] {
  const live = orders.filter((o) => o.status !== 'Cancelled')
  const points: DayPoint[] = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(d.getDate() - i)
    const next = new Date(d)
    next.setDate(next.getDate() + 1)
    const dayOrders = live.filter((o) => {
      const t = new Date(o.placedAt).getTime()
      return t >= d.getTime() && t < next.getTime()
    })
    points.push({
      label: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      revenue: dayOrders.reduce((s, o) => s + o.totals.total, 0),
      orders: dayOrders.length,
    })
  }
  return points
}

export function monthlySales(orders: Order[], months = 6): DayPoint[] {
  const live = orders.filter((o) => o.status !== 'Cancelled')
  const points: DayPoint[] = []
  const now = new Date()
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const monthOrders = live.filter((o) => {
      const t = new Date(o.placedAt).getTime()
      return t >= d.getTime() && t < next.getTime()
    })
    points.push({
      label: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      revenue: monthOrders.reduce((s, o) => s + o.totals.total, 0),
      orders: monthOrders.length,
    })
  }
  return points
}

export interface BestSeller {
  productId: string
  name: string
  qty: number
  revenue: number
  image?: string
}

export function bestSellers(orders: Order[], productsList: Product[], limit = 5): BestSeller[] {
  const live = orders.filter((o) => o.status !== 'Cancelled')
  const map = new Map<string, { qty: number; revenue: number }>()
  for (const o of live) {
    for (const item of o.items) {
      const cur = map.get(item.productId) ?? { qty: 0, revenue: 0 }
      cur.qty += item.qty
      cur.revenue += item.price * item.qty
      map.set(item.productId, cur)
    }
  }
  return [...map.entries()]
    .map(([productId, v]) => {
      const p = productsList.find((x) => x.id === productId)
      return { productId, name: p?.name ?? productId, qty: v.qty, revenue: v.revenue, image: p?.image }
    })
    .sort((a, b) => b.qty - a.qty)
    .slice(0, limit)
}
