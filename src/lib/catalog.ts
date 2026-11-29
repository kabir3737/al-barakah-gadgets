/**
 * Merged shop catalogue (Steps 7–8).
 *
 * The shop reads through here, not directly from data/products.ts.
 * Two sources, in priority order:
 *  1. Supabase (when connected and the tables answer) — the real
 *     backend. Products/categories are fetched dynamically and cached
 *     here; `loadRemoteCatalog()` refreshes the cache.
 *  2. Local sample catalogue + the admin overlay (added / edited /
 *     deleted products and categories) — the labelled demo mode.
 * The shop re-reads on the 'abg-catalog-change' event.
 */
import { useEffect, useState } from 'react'
import { categories as sampleCategories, products as sampleProducts, type Category, type Product } from '../data/products'
import {
  readAdminCategories,
  readAdminProducts,
  readDeletedCategoryIds,
  readDeletedProductIds,
} from './admin/data'
import { fetchCategories, fetchProducts, isShopBackendReady } from './supabaseDb'

/** Remote cache — null means "no remote catalogue loaded yet". */
let remoteProducts: Product[] | null = null
let remoteCategories: Category[] | null = null

export function isRemoteCatalog(): boolean {
  return remoteProducts !== null
}

/**
 * Fetch products + categories from Supabase and make them the shop's
 * catalogue. Returns true when the remote catalogue is in use.
 * An empty remote catalogue is NOT adopted — the shop keeps the local
 * sample catalogue instead (the admin can import it with one click).
 */
export async function loadRemoteCatalog(): Promise<boolean> {
  if (!(await isShopBackendReady())) return false
  const [products, categories] = await Promise.all([fetchProducts(), fetchCategories()])
  if (!products || products.length === 0) return false
  remoteProducts = products
  remoteCategories = categories ?? sampleCategories
  if (typeof window !== 'undefined') {
    // 'abg-catalog-loaded' (not 'abg-catalog-change') so the module
    // listener below does not re-trigger a reload — no loop.
    window.dispatchEvent(new Event('abg-catalog-loaded'))
  }
  return true
}

/** Drop the remote cache (e.g. after signing out of the backend). */
export function clearRemoteCatalog(): void {
  remoteProducts = null
  remoteCategories = null
}

export function getCatalogProducts(): Product[] {
  if (remoteProducts) return remoteProducts
  const overrides = readAdminProducts()
  const overrideById = new Map(overrides.map((p) => [p.id, p]))
  const deleted = new Set(readDeletedProductIds())
  const base = sampleProducts
    .filter((p) => !deleted.has(p.id))
    .map((p) => overrideById.get(p.id) ?? p)
  const added = overrides.filter((p) => !sampleProducts.some((s) => s.id === p.id))
  return [...base, ...added]
}

export function getCatalogProductById(id: string): Product | undefined {
  return getCatalogProducts().find((p) => p.id === id)
}

export function getCatalogCategories(): Category[] {
  if (remoteCategories) return remoteCategories
  const overrides = readAdminCategories()
  const overrideById = new Map(overrides.map((c) => [c.id, c]))
  const deleted = new Set(readDeletedCategoryIds())
  const base = sampleCategories
    .filter((c) => !deleted.has(c.id))
    .map((c) => overrideById.get(c.id) ?? c)
  const added = overrides.filter((c) => !sampleCategories.some((s) => s.id === c.id))
  return [...base, ...added]
}

export function getCatalogBrands(): string[] {
  return [...new Set(getCatalogProducts().map((p) => p.brand))].sort()
}

export function catalogPriceRange(): { min: number; max: number } {
  const list = getCatalogProducts()
  if (list.length === 0) return { min: 0, max: 0 }
  return { min: Math.min(...list.map((p) => p.price)), max: Math.max(...list.map((p) => p.price)) }
}

export function countByCategoryIn(list: Product[], categoryId: string): number {
  return list.filter((p) => p.categoryId === categoryId).length
}

/** Live catalogue — updates when an admin saves a product or category. */
export function useCatalogProducts(): Product[] {
  const [list, setList] = useState<Product[]>(() => getCatalogProducts())
  useEffect(() => {
    const handler = () => setList(getCatalogProducts())
    window.addEventListener('abg-catalog-change', handler)
    window.addEventListener('abg-catalog-loaded', handler)
    return () => {
      window.removeEventListener('abg-catalog-change', handler)
      window.removeEventListener('abg-catalog-loaded', handler)
    }
  }, [])
  return list
}

/** Refresh the remote cache whenever the catalogue changes while it is active. */
if (typeof window !== 'undefined') {
  window.addEventListener('abg-catalog-change', () => {
    if (remoteProducts !== null) void loadRemoteCatalog()
  })
}

export function useCatalogCategories(): Category[] {
  const [list, setList] = useState<Category[]>(() => getCatalogCategories())
  useEffect(() => {
    const handler = () => setList(getCatalogCategories())
    window.addEventListener('abg-catalog-change', handler)
    window.addEventListener('abg-catalog-loaded', handler)
    return () => {
      window.removeEventListener('abg-catalog-change', handler)
      window.removeEventListener('abg-catalog-loaded', handler)
    }
  }, [])
  return list
}
