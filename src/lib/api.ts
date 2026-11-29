import type { Category, Product } from '../data/products'
import { getCatalogCategories, getCatalogProductById, getCatalogProducts } from './catalog'
import { getSettings } from './settings'

/**
 * Data layer (Step 7).
 * Reads go through the merged catalogue (sample data + admin edits).
 * When Supabase is connected, the admin data layer reads the `products`
 * table instead — components keep calling the same functions.
 */
export async function getProducts(): Promise<Product[]> {
  return getCatalogProducts()
}

export async function getCategories(): Promise<Category[]> {
  return getCatalogCategories()
}

export async function getFeaturedProducts(): Promise<Product[]> {
  const settings = getSettings()
  const catalog = getCatalogProducts()
  if (settings.featuredIds.length > 0) {
    return settings.featuredIds
      .map((id) => catalog.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p))
  }
  return catalog.filter((p) => p.featured)
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return getCatalogProductById(id)
}
