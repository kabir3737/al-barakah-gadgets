/**
 * Supabase data layer (Step 8) — the real backend.
 *
 * Every function here talks to the tables created by
 * supabase/migrations/001_admin.sql + 002_full_backend.sql.
 *
 * Rules:
 *  - Reads return `null` on failure so callers fall back to the
 *    clearly-labelled local demo data instead of pretending success.
 *  - Mutations THROW on failure — a failed write is reported, never
 *    silently treated as done.
 *  - Only the anon key is used (see src/lib/supabase.ts). Row Level
 *    Security enforces who may read/write what; the service_role key
 *    is never used in frontend code.
 *  - Money is computed server-side by place_order(); the client only
 *    sends items, customer, delivery, payment method and coupon code.
 */
import { supabase, isSupabaseConfigured } from './supabase'
import {
  categories as sampleCategories,
  products as sampleProducts,
  type Category,
  type Product,
} from '../data/products'
import type { Order, OrderItem, PaymentMethod } from './orders'
import type { SiteSettings } from './settings'
import type { AuthUser } from './auth'

export const slugify = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'product'

/* ------------------------------------------------------------------ */
/* Backend status — what is configured, what is missing               */
/* ------------------------------------------------------------------ */

export const REQUIRED_TABLES = [
  'profiles',
  'products',
  'categories',
  'product_images',
  'orders',
  'order_items',
  'addresses',
  'wishlists',
  'reviews',
  'coupons',
  'banners',
  'store_settings',
] as const

export interface BackendStatus {
  configured: boolean
  tablesReady: boolean
  missing: string[]
  /** Tables that exist, for the setup checklist. */
  present: string[]
}

let statusCache: BackendStatus | null = null

export function resetBackendStatusCache(): void {
  statusCache = null
}

async function tableExists(name: string): Promise<boolean> {
  if (!supabase) return false
  // Plain GET with limit 0 (no rows travel). Do NOT use head: true here:
  // a HEAD request to a missing table comes back as 204 with no error,
  // which would falsely report a missing table as present.
  const { error } = await supabase.from(name).select('id').limit(0)
  // Only a missing table means "not usable": PostgREST answers 404
  // PGRST205 ("Could not find the table ... in the schema cache").
  // Any other error still proves the table exists — this role just
  // cannot read it (401/42501 privilege or RLS denial on the per-user
  // tables for guests, or 42703 because wishlists has no `id` column).
  // Counting those as "missing" silently disabled the whole remote
  // backend (isRemoteReady gates checkout, account and admin pages),
  // so they count as present here.
  if (!error) return true
  return error.code !== 'PGRST205'
}

/** Probes every required table. Result is cached for the session. */
export async function getBackendStatus(): Promise<BackendStatus> {
  if (statusCache) return statusCache
  if (!isSupabaseConfigured || !supabase) {
    statusCache = { configured: false, tablesReady: false, missing: [...REQUIRED_TABLES], present: [] }
    return statusCache
  }
  const present: string[] = []
  const missing: string[] = []
  for (const table of REQUIRED_TABLES) {
    if (await tableExists(table)) present.push(table)
    else missing.push(table)
  }
  statusCache = { configured: true, tablesReady: missing.length === 0, missing, present }
  return statusCache
}

/** True when Supabase is configured and the shop tables answer. */
export async function isShopBackendReady(): Promise<boolean> {
  if (!isSupabaseConfigured) return false
  const status = await getBackendStatus()
  return ['products', 'categories', 'store_settings', 'product_images'].every((t) => status.present.includes(t))
}

/** True when the full backend (all tables) is available. */
export async function isRemoteReady(): Promise<boolean> {
  const status = await getBackendStatus()
  return status.configured && status.tablesReady
}

/* ------------------------------------------------------------------ */
/* Row mappers                                                        */
/* ------------------------------------------------------------------ */

type Row = Record<string, unknown>

const asString = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback)
const asNumber = (v: unknown, fallback = 0): number => (typeof v === 'number' ? v : Number(v) || fallback)
const asBool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback)

function specsFromRow(v: unknown): Array<[string, string]> {
  if (!Array.isArray(v)) return []
  return v
    .filter((row) => Array.isArray(row) && row.length >= 2)
    .map(([k, val]) => [String(k), String(val)] as [string, string])
}

export function rowToProduct(row: Row): Product {
  return {
    id: asString(row.id),
    name: asString(row.name),
    brand: asString(row.brand),
    categoryId: asString(row.category_id),
    category: asString(row.category_id), // resolved by the caller against categories
    price: asNumber(row.price),
    oldPrice: row.compare_at_price != null ? asNumber(row.compare_at_price) : undefined,
    rating: asNumber(row.rating, 4.5),
    reviews: asNumber(row.reviews, 0),
    stock: asNumber(row.stock_quantity, 0),
    sold: asNumber(row.sold, 0),
    createdAt: asString(row.created_at, new Date().toISOString()).slice(0, 10),
    badge: (row.badge as Product['badge']) ?? undefined,
    featured: asBool(row.is_featured),
    isNew: asBool(row.is_new),
    isBestSeller: asBool(row.is_best_seller),
    image: (row.image as string | null) ?? undefined,
    imageLabel: asString(row.image_label, asString(row.name)),
    icon: asString(row.icon, 'package'),
    description: asString(row.description),
    specs: specsFromRow(row.specifications),
  }
}

function productToRow(p: Product): Row {
  return {
    id: p.id,
    name: p.name,
    slug: slugify(p.name),
    description: p.description,
    price: p.price,
    compare_at_price: p.oldPrice ?? null,
    category_id: p.categoryId,
    brand: p.brand,
    sku: `SKU-${p.id.toUpperCase().replace(/[^A-Z0-9]/g, '')}`,
    stock_quantity: p.stock,
    specifications: p.specs,
    is_featured: p.featured ?? false,
    is_active: true,
    rating: p.rating,
    reviews: p.reviews,
    sold: p.sold,
    badge: p.badge ?? null,
    is_new: p.isNew ?? false,
    is_best_seller: p.isBestSeller ?? false,
    image: p.image ?? null,
    image_label: p.imageLabel,
    icon: p.icon,
  }
}

export function rowToCategory(row: Row): Category {
  return {
    id: asString(row.id),
    name: asString(row.name),
    tagline: asString(row.tagline),
    icon: asString(row.icon, 'package'),
  }
}

function categoryToRow(c: Category): Row {
  return {
    id: c.id,
    name: c.name,
    slug: slugify(c.name),
    tagline: c.tagline,
    icon: c.icon,
    sort_order: 0,
    is_active: true,
  }
}

export function rowToCoupon(row: Row): import('./admin/data').Coupon {
  return {
    id: asString(row.id),
    code: asString(row.code),
    type: (row.type as 'percent' | 'fixed') ?? 'percent',
    value: asNumber(row.value),
    minOrder: asNumber(row.min_order),
    expiresAt: (row.expires_at as string | null) ?? null,
    active: asBool(row.active, true),
    usageCount: asNumber(row.usage_count),
  }
}

function couponToRow(c: import('./admin/data').Coupon): Row {
  return {
    id: c.id,
    code: c.code,
    type: c.type,
    value: c.value,
    min_order: c.minOrder,
    expires_at: c.expiresAt,
    active: c.active,
    usage_count: c.usageCount,
  }
}

export function rowToBanner(row: Row): import('./admin/data').PromoBanner {
  return {
    id: asString(row.id),
    eyebrow: asString(row.eyebrow),
    title: asString(row.title),
    highlight: asString(row.highlight),
    subtitle: asString(row.subtitle),
    ctaText: asString(row.cta_text, 'Shop Now'),
    ctaLink: asString(row.cta_link, '/shop'),
    image: (row.image as string | null) ?? undefined,
    showCountdown: asBool(row.show_countdown),
    active: asBool(row.active, true),
    sortOrder: asNumber(row.sort_order),
  }
}

function bannerToRow(b: import('./admin/data').PromoBanner): Row {
  return {
    id: b.id,
    eyebrow: b.eyebrow,
    title: b.title,
    highlight: b.highlight,
    subtitle: b.subtitle,
    cta_text: b.ctaText,
    cta_link: b.ctaLink,
    image: b.image ?? null,
    show_countdown: b.showCountdown,
    active: b.active,
    sort_order: b.sortOrder,
  }
}

export function rowToSettings(row: Row): SiteSettings {
  return {
    phone: asString(row.phone, '+880 1703-129437'),
    email: asString(row.email, 'kabirhumaun3737@gmail.com'),
    address: asString(row.address, 'Rajshahi, Bangladesh'),
    facebook: asString(row.facebook, '#'),
    instagram: asString(row.instagram, '#'),
    youtube: asString(row.youtube, '#'),
    whatsapp: asString(row.whatsapp, '#'),
    freeDeliveryOver: asNumber(row.free_delivery_over, 3000),
    deliveryFee: asNumber(row.delivery_fee, 60),
    insideDhakaFee: asNumber(row.inside_dhaka_fee, asNumber(row.delivery_fee, 60)),
    outsideDhakaFee: asNumber(row.outside_dhaka_fee, 120),
    featuredIds: Array.isArray(row.featured_ids) ? (row.featured_ids as string[]) : [],
    homeCategoryIds: Array.isArray(row.home_category_ids) ? (row.home_category_ids as string[]) : [],
  }
}

export interface RemoteReview {
  id: string
  productId: string
  productName: string
  name: string
  location: string
  rating: number
  text: string
  isVisible: boolean
  createdAt: string
}

export interface RemoteAddress {
  id: string
  label: string
  name: string
  phone: string
  division: string
  district: string
  area: string
  address: string
  isDefault: boolean
}

export function rowToAddress(row: Row): RemoteAddress {
  return {
    id: asString(row.id),
    label: asString(row.label, 'Home'),
    name: asString(row.recipient_name),
    phone: asString(row.phone),
    division: asString(row.division),
    district: asString(row.district),
    area: asString(row.area),
    address: asString(row.address),
    isDefault: asBool(row.is_default),
  }
}

function orderItemsFromRows(rows: unknown): OrderItem[] {
  if (!Array.isArray(rows)) return []
  return rows.map((r) => {
    const row = r as Row
    return {
      productId: asString(row.product_id),
      name: asString(row.product_name),
      brand: '',
      category: '',
      price: asNumber(row.unit_price),
      qty: asNumber(row.quantity, 1),
    }
  })
}

export function rowToOrder(row: Row): Order {
  const items = orderItemsFromRows(row.order_items)
  return {
    id: asString(row.id),
    placedAt: asString(row.created_at, new Date().toISOString()),
    items,
    customer: {
      name: asString(row.customer_name),
      phone: asString(row.customer_phone),
      email: (row.customer_email as string | null) ?? undefined,
    },
    delivery: {
      division: asString((row.delivery_address as Row | null)?.division),
      district: asString((row.delivery_address as Row | null)?.district),
      area: asString((row.delivery_address as Row | null)?.area),
      address: asString((row.delivery_address as Row | null)?.address),
      notes: ((row.delivery_address as Row | null)?.notes as string | undefined) ?? undefined,
    },
    paymentMethod: (row.payment_method as PaymentMethod) ?? 'cod',
    status: (row.order_status as Order['status']) ?? 'Confirmed',
    paymentStatus: (row.payment_status as Order['paymentStatus']) ?? 'Unpaid',
    trackingNumber: (row.tracking_number as string | null) ?? undefined,
    courier: (row.courier as Order['courier']) ?? undefined,
    deliveryStatus: (row.delivery_status as string | null) ?? undefined,
    consignmentId: (row.consignment_id as string | null) ?? undefined,
    courierFee: row.courier_fee != null ? asNumber(row.courier_fee) : undefined,
    totals: {
      subtotal: asNumber(row.subtotal),
      discount: asNumber(row.discount),
      delivery: asNumber(row.delivery_charge),
      total: asNumber(row.total_amount),
    },
  }
}

/* ------------------------------------------------------------------ */
/* Reads (null on failure — callers fall back to local demo data)     */
/* ------------------------------------------------------------------ */

export async function fetchProducts(includeInactive = false): Promise<Product[] | null> {
  if (!supabase) return null
  let query = supabase.from('products').select('*').order('created_at', { ascending: false })
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error || !data) return null
  const cats = await fetchCategories()
  const byId = new Map((cats ?? []).map((c) => [c.id, c.name]))
  return data.map((row) => {
    const p = rowToProduct(row as Row)
    p.category = byId.get(p.categoryId) ?? p.categoryId
    return p
  })
}

export async function fetchCategories(): Promise<Category[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error || !data) return null
  return data.map((row) => rowToCategory(row as Row))
}

export async function fetchProductImages(productId: string): Promise<string[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('product_images')
    .select('url')
    .eq('product_id', productId)
    .order('sort_order', { ascending: true })
  if (error || !data) return []
  return data.map((row) => String((row as Row).url))
}

export async function fetchActiveCoupons(): Promise<import('./admin/data').Coupon[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('coupons').select('*').eq('active', true)
  if (error || !data) return null
  return data.map((row) => rowToCoupon(row as Row))
}

export async function fetchAllCoupons(): Promise<import('./admin/data').Coupon[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('coupons').select('*').order('code')
  if (error || !data) return null
  return data.map((row) => rowToCoupon(row as Row))
}

export async function fetchBanners(): Promise<import('./admin/data').PromoBanner[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('banners')
    .select('*')
    .order('sort_order', { ascending: true })
  if (error || !data) return null
  return data.map((row) => rowToBanner(row as Row))
}

export async function fetchStoreSettings(): Promise<SiteSettings | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).single()
  if (error || !data) return null
  return rowToSettings(data as Row)
}

export async function fetchAddresses(userId: string): Promise<RemoteAddress[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('addresses')
    .select('*')
    .eq('user_id', userId)
    .order('is_default', { ascending: false })
  if (error || !data) return null
  return data.map((row) => rowToAddress(row as Row))
}

export async function fetchWishlistIds(userId: string): Promise<string[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('wishlists').select('product_id').eq('user_id', userId)
  if (error || !data) return null
  return data.map((row) => String((row as Row).product_id))
}

export async function fetchReviews(productId: string, includeHidden = false): Promise<RemoteReview[] | null> {
  if (!supabase) return null
  let query = supabase.from('reviews').select('*').eq('product_id', productId)
  if (!includeHidden) query = query.eq('is_visible', true)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error || !data) return null
  return data.map((row) => {
    const r = row as Row
    return {
      id: asString(r.id),
      productId: asString(r.product_id),
      productName: '',
      name: asString(r.reviewer_name),
      location: '',
      rating: asNumber(r.rating),
      text: asString(r.review_text),
      isVisible: asBool(r.is_visible, true),
      createdAt: asString(r.created_at),
    }
  })
}

export async function fetchAllReviews(): Promise<RemoteReview[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(200)
  if (error || !data) return null
  return data.map((row) => {
    const r = row as Row
    return {
      id: asString(r.id),
      productId: asString(r.product_id),
      productName: '',
      name: asString(r.reviewer_name),
      location: '',
      rating: asNumber(r.rating),
      text: asString(r.review_text),
      isVisible: asBool(r.is_visible, true),
      createdAt: asString(r.created_at),
    }
  })
}

export async function fetchOrdersByEmail(email: string): Promise<Order[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('customer_email', email.toLowerCase())
    .order('created_at', { ascending: false })
  if (error || !data) return null
  return data.map((row) => rowToOrder(row as Row))
}

export async function fetchAllOrders(): Promise<Order[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false })
    .limit(200)
  if (error || !data) return null
  return data.map((row) => rowToOrder(row as Row))
}

export interface RemoteCustomer {
  id: string
  name: string
  email: string
  phone: string
  role: string
  createdAt?: string
}

export async function fetchCustomers(): Promise<RemoteCustomer[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
  if (error || !data) return null
  return data.map((row) => {
    const r = row as Row
    return {
      id: asString(r.id),
      name: asString(r.full_name),
      email: asString(r.email),
      phone: asString(r.phone),
      role: asString(r.role, 'customer'),
      createdAt: asString(r.created_at),
    }
  })
}

/* ------------------------------------------------------------------ */
/* Mutations (throw on failure — never pretend success)               */
/* ------------------------------------------------------------------ */

function mustSupabase() {
  if (!supabase) throw new Error('Supabase is not connected. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and run migrations 001 + 002.')
  return supabase
}

export async function upsertProductRow(product: Product): Promise<void> {
  const client = mustSupabase()
  const row = productToRow(product)
  const { error } = await client.from('products').upsert(row, { onConflict: 'id' })
  if (error) {
    // Slug collision (same name, different product): retry once with a unique slug.
    if (error.message.includes('products_slug_unique')) {
      const { error: retryError } = await client
        .from('products')
        .upsert({ ...row, slug: `${row.slug}-${Date.now().toString(36)}` }, { onConflict: 'id' })
      if (retryError) throw new Error(`Could not save product: ${retryError.message}`)
      return
    }
    throw new Error(`Could not save product: ${error.message}`)
  }
  // Keep the product_images table in step with the main image.
  if (product.image) {
    await client.from('product_images').delete().eq('product_id', product.id).eq('is_primary', true)
    const { error: imgError } = await client
      .from('product_images')
      .insert({ product_id: product.id, url: product.image, sort_order: 0, is_primary: true })
    if (imgError) console.warn('[supabase] product image row failed:', imgError.message)
  }
}

export async function deleteProductRow(id: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('products').update({ is_active: false }).eq('id', id)
  if (error) throw new Error(`Could not delete product: ${error.message}`)
}

export async function upsertCategoryRow(category: Category): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('categories').upsert(categoryToRow(category), { onConflict: 'id' })
  if (error) throw new Error(`Could not save category: ${error.message}`)
}

export async function deleteCategoryRow(id: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('categories').update({ is_active: false }).eq('id', id)
  if (error) throw new Error(`Could not delete category: ${error.message}`)
}

export async function upsertCouponRow(coupon: import('./admin/data').Coupon): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('coupons').upsert(couponToRow(coupon), { onConflict: 'id' })
  if (error) throw new Error(`Could not save coupon: ${error.message}`)
}

export async function deleteCouponRow(id: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('coupons').delete().eq('id', id)
  if (error) throw new Error(`Could not delete coupon: ${error.message}`)
}

export async function upsertBannerRow(banner: import('./admin/data').PromoBanner): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('banners').upsert(bannerToRow(banner), { onConflict: 'id' })
  if (error) throw new Error(`Could not save banner: ${error.message}`)
}

export async function deleteBannerRow(id: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('banners').delete().eq('id', id)
  if (error) throw new Error(`Could not delete banner: ${error.message}`)
}

export async function upsertSettingsRow(settings: SiteSettings): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('store_settings').upsert({
    id: 1,
    phone: settings.phone,
    email: settings.email,
    address: settings.address,
    facebook: settings.facebook,
    instagram: settings.instagram,
    youtube: settings.youtube,
    whatsapp: settings.whatsapp,
    free_delivery_over: settings.freeDeliveryOver,
    delivery_fee: settings.deliveryFee,
    inside_dhaka_fee: settings.insideDhakaFee,
    outside_dhaka_fee: settings.outsideDhakaFee,
    featured_ids: settings.featuredIds,
    home_category_ids: settings.homeCategoryIds,
  }, { onConflict: 'id' })
  if (error) throw new Error(`Could not save settings: ${error.message}`)
}

export async function updateOrderRow(
  id: string,
  patch: Partial<{
    status: Order['status']
    paymentStatus: Order['paymentStatus']
    trackingNumber: string
    courier: Order['courier']
    deliveryStatus: string
    consignmentId: string
  }>,
): Promise<void> {
  const client = mustSupabase()
  const row: Row = {}
  if (patch.status) row.order_status = patch.status
  if (patch.paymentStatus) row.payment_status = patch.paymentStatus
  if (patch.trackingNumber !== undefined) row.tracking_number = patch.trackingNumber || null
  if (patch.courier !== undefined) row.courier = patch.courier || null
  if (patch.deliveryStatus !== undefined) row.delivery_status = patch.deliveryStatus || null
  if (patch.consignmentId !== undefined) row.consignment_id = patch.consignmentId || null
  const { error } = await client.from('orders').update(row).eq('id', id)
  if (error) throw new Error(`Could not update order: ${error.message}`)
}

/** One payment attempt, as stored by the Edge Functions (migration 003). */
export interface PaymentRecord {
  id: string
  orderId: string
  gateway: 'sslcommerz' | 'bkash' | 'nagad'
  transactionId: string
  gatewayRef?: string
  amount: number
  status: 'initiated' | 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'
  createdAt: string
}

export function rowToPayment(row: Row): PaymentRecord {
  return {
    id: asString(row.id),
    orderId: asString(row.order_id),
    gateway: (row.gateway as PaymentRecord['gateway']) ?? 'sslcommerz',
    transactionId: asString(row.transaction_id),
    gatewayRef: (row.gateway_ref as string | null) ?? undefined,
    amount: asNumber(row.amount),
    status: (row.status as PaymentRecord['status']) ?? 'initiated',
    createdAt: asString(row.created_at, new Date().toISOString()),
  }
}

/** Every payment attempt for one order, newest first (admin + the order's owner). */
export async function fetchPaymentsForOrder(orderId: string): Promise<PaymentRecord[] | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false })
  if (error || !data) return null
  return data.map((row) => rowToPayment(row as Row))
}

/** Secure order creation — all money and stock checks run in the database. */
export async function placeOrderRpc(args: {
  userId: string | null
  customer: { name: string; phone: string; email?: string }
  delivery: { division: string; district: string; area: string; address: string; notes?: string }
  items: Array<{ productId: string; qty: number }>
  paymentMethod: PaymentMethod
  couponCode?: string | null
}): Promise<{ id: string; orderNumber: string; subtotal: number; discount: number; delivery: number; totalAmount: number }> {
  const client = mustSupabase()
  const { data, error } = await client.rpc('place_order', {
    p_user_id: args.userId,
    p_customer: { name: args.customer.name, phone: args.customer.phone, email: args.customer.email ?? null },
    p_delivery: args.delivery,
    p_items: args.items.map((i) => ({ product_id: i.productId, quantity: i.qty })),
    p_payment_method: args.paymentMethod,
    p_coupon_code: args.couponCode ?? null,
  })
  if (error) throw new Error(error.message)
  const row = data as Row
  return {
    id: asString(row.id),
    orderNumber: asString(row.order_number),
    subtotal: asNumber(row.subtotal),
    discount: asNumber(row.discount),
    delivery: asNumber(row.delivery_charge),
    totalAmount: asNumber(row.total_amount),
  }
}

/** A customer cancelling their own order (Pending / Confirmed only) — restores stock server-side. */
export async function cancelOwnOrderRpc(orderId: string): Promise<boolean> {
  const client = mustSupabase()
  const { data, error } = await client.rpc('cancel_own_order', { p_order_id: orderId })
  if (error) throw new Error(error.message)
  return data === true
}

/** Admin cancel — restores stock server-side. Returns false if it was already cancelled. */
export async function cancelOrderRpc(orderId: string): Promise<boolean> {
  const client = mustSupabase()
  const { data, error } = await client.rpc('cancel_order', { p_order_id: orderId })
  if (error) throw new Error(error.message)
  return data === true
}

export async function addAddressRow(
  userId: string,
  address: Omit<RemoteAddress, 'id' | 'isDefault'> & { isDefault?: boolean },
): Promise<RemoteAddress> {
  const client = mustSupabase()
  if (address.isDefault) {
    await client.from('addresses').update({ is_default: false }).eq('user_id', userId)
  }
  const { data, error } = await client
    .from('addresses')
    .insert({
      user_id: userId,
      label: address.label,
      recipient_name: address.name,
      phone: address.phone,
      division: address.division,
      district: address.district,
      area: address.area,
      address: address.address,
      is_default: address.isDefault ?? false,
    })
    .select()
    .single()
  if (error || !data) throw new Error(`Could not save address: ${error?.message ?? 'unknown error'}`)
  return rowToAddress(data as Row)
}

export async function deleteAddressRow(id: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('addresses').delete().eq('id', id)
  if (error) throw new Error(`Could not delete address: ${error.message}`)
}

export async function updateAddressRow(
  id: string,
  address: Omit<RemoteAddress, 'id' | 'isDefault'> & { isDefault?: boolean },
): Promise<void> {
  const client = mustSupabase()
  if (address.isDefault) {
    const { data } = await client.from('addresses').select('user_id').eq('id', id).single()
    if (data) await client.from('addresses').update({ is_default: false }).eq('user_id', String((data as Row).user_id))
  }
  const { error } = await client
    .from('addresses')
    .update({
      label: address.label,
      recipient_name: address.name,
      phone: address.phone,
      division: address.division,
      district: address.district,
      area: address.area,
      address: address.address,
      is_default: address.isDefault ?? false,
    })
    .eq('id', id)
  if (error) throw new Error(`Could not update address: ${error.message}`)
}

export async function setDefaultAddressRow(userId: string, id: string): Promise<void> {
  const client = mustSupabase()
  await client.from('addresses').update({ is_default: false }).eq('user_id', userId)
  const { error } = await client.from('addresses').update({ is_default: true }).eq('id', id)
  if (error) throw new Error(`Could not set default address: ${error.message}`)
}

export async function addWishlistRow(userId: string, productId: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('wishlists').upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id' })
  if (error) throw new Error(`Could not save wishlist: ${error.message}`)
}

export async function removeWishlistRow(userId: string, productId: string): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('wishlists').delete().eq('user_id', userId).eq('product_id', productId)
  if (error) throw new Error(`Could not update wishlist: ${error.message}`)
}

export async function submitReviewRow(args: {
  productId: string
  userId: string | null
  reviewerName: string
  rating: number
  text: string
}): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('reviews').insert({
    product_id: args.productId,
    user_id: args.userId,
    reviewer_name: args.reviewerName,
    rating: args.rating,
    review_text: args.text,
    is_visible: true,
  })
  if (error) throw new Error(`Could not submit review: ${error.message}`)
}

export async function setReviewVisible(id: string, visible: boolean): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('reviews').update({ is_visible: visible }).eq('id', id)
  if (error) throw new Error(`Could not update review: ${error.message}`)
}

export async function setUserRole(userId: string, role: 'admin' | 'customer'): Promise<void> {
  const client = mustSupabase()
  const { error } = await client.from('profiles').update({ role }).eq('id', userId)
  if (error) throw new Error(`Could not update role: ${error.message}`)
}

/* ------------------------------------------------------------------ */
/* Sample catalogue import — one click in Admin → Dashboard           */
/* ------------------------------------------------------------------ */

export async function importSampleCatalog(): Promise<{ categories: number; products: number }> {
  const client = mustSupabase()
  const { error: catError } = await client
    .from('categories')
    .upsert(sampleCategories.map(categoryToRow), { onConflict: 'id' })
  if (catError) throw new Error(`Could not import categories: ${catError.message}`)
  const { error: prodError } = await client
    .from('products')
    .upsert(sampleProducts.map(productToRow), { onConflict: 'id' })
  if (prodError) throw new Error(`Could not import products: ${prodError.message}`)
  const imageRows = sampleProducts
    .filter((p) => p.image)
    .map((p) => ({ product_id: p.id, url: p.image as string, sort_order: 0, is_primary: true }))
  if (imageRows.length > 0) {
    await client.from('product_images').delete().in('product_id', imageRows.map((r) => r.product_id))
    const { error: imgError } = await client.from('product_images').insert(imageRows)
    if (imgError) console.warn('[supabase] product_images import failed:', imgError.message)
  }
  return { categories: sampleCategories.length, products: sampleProducts.length }
}

export type { AuthUser }
