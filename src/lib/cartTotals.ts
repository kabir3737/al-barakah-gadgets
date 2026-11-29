import { DELIVERY_FEE, FREE_DELIVERY_OVER } from '../data/products'
import { getCatalogProducts } from './catalog'
import { deliveryFeeFor, getSettings, type DeliveryZone } from './settings'
import type { CartItem } from '../store/StoreContext'

export interface CartTotals {
  itemCount: number
  /** Sum of list prices (old price where one exists) × qty. */
  subtotal: number
  /** Savings from discounts — subtotal minus the amount actually charged for items. */
  discount: number
  /** Amount charged for items (current prices × qty). */
  itemsTotal: number
  delivery: number
  total: number
  toFreeDelivery: number
}

export interface AppliedCoupon {
  code: string
  type: 'percent' | 'fixed'
  value: number
  minOrder: number
}

/** Coupon discount on the items total (before delivery). 0 when it does not apply. */
export function couponDiscountFor(coupon: AppliedCoupon | null, itemsTotal: number): number {
  if (!coupon) return 0
  if (itemsTotal < coupon.minOrder) return 0
  if (coupon.type === 'percent') return Math.round((itemsTotal * coupon.value) / 100)
  return Math.min(coupon.value, itemsTotal)
}

/**
 * The single source of truth for cart maths, shared by the cart page,
 * checkout and the confirmation page.
 *
 * subtotal − discount + delivery = total
 * Delivery is free when itemsTotal reaches the free-delivery
 * threshold, otherwise the zone fee applies: inside Dhaka
 * (district = Dhaka) uses insideDhakaFee, every other district
 * uses outsideDhakaFee. A coupon reduces the items total (and
 * therefore the free-delivery threshold check) before delivery
 * is added. The server re-computes all of this in place_order()
 * — the client figure is a preview only.
 */
export function computeTotals(
  cart: CartItem[],
  coupon: AppliedCoupon | null = null,
  zone: DeliveryZone = 'inside',
): CartTotals {
  const products = getCatalogProducts()
  const settings = getSettings()
  const freeOver = settings.freeDeliveryOver || FREE_DELIVERY_OVER
  const fee = deliveryFeeFor(zone, settings) || DELIVERY_FEE
  let subtotal = 0
  let itemsTotal = 0
  let itemCount = 0
  for (const item of cart) {
    const p = products.find((x) => x.id === item.productId)
    if (!p) continue
    subtotal += (p.oldPrice ?? p.price) * item.qty
    itemsTotal += p.price * item.qty
    itemCount += item.qty
  }
  const couponDiscount = couponDiscountFor(coupon, itemsTotal)
  const discount = subtotal - itemsTotal + couponDiscount
  const afterCoupon = itemsTotal - couponDiscount
  const delivery = afterCoupon === 0 || afterCoupon >= freeOver ? 0 : fee
  return {
    itemCount,
    subtotal,
    discount,
    itemsTotal,
    delivery,
    total: afterCoupon + delivery,
    toFreeDelivery: Math.max(0, freeOver - afterCoupon),
  }
}
