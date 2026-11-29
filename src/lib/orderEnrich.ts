/**
 * Remote orders carry only the line-item snapshot (name, price, qty).
 * Fill brand, category and image from the shop catalogue so order
 * pages render exactly like local orders.
 */
import { getCatalogProductById } from './catalog'
import type { Order } from './orders'

export function enrichOrders(orders: Order[]): Order[] {
  return orders.map((o) => ({
    ...o,
    items: o.items.map((item) => {
      const p = getCatalogProductById(item.productId)
      return p ? { ...item, brand: p.brand, category: p.category, image: p.image } : item
    }),
  }))
}
