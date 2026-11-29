import type { Product } from '../data/products'
import { getCatalogProducts } from './catalog'

/** Related = same category. Similar = same brand, or a close price — different products from the related set. */
export function getRelated(product: Product, count = 4): Product[] {
  const products = getCatalogProducts()
  return products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, count)
}

export function getSimilar(product: Product, count = 4): Product[] {
  const products = getCatalogProducts()
  const relatedIds = new Set(getRelated(product, 99).map((p) => p.id))
  const sameBrand = products.filter(
    (p) => p.brand === product.brand && p.id !== product.id && !relatedIds.has(p.id),
  )
  const closePrice = products.filter(
    (p) =>
      p.id !== product.id &&
      !relatedIds.has(p.id) &&
      !sameBrand.some((b) => b.id === p.id) &&
      Math.abs(p.price - product.price) / product.price <= 0.3,
  )
  const rest = products
    .filter((p) => p.id !== product.id && !relatedIds.has(p.id))
    .sort((a, b) => b.rating - a.rating || b.sold - a.sold)
  return [...sameBrand, ...closePrice, ...rest]
    .filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i)
    .slice(0, count)
}

/** Warranty period by category — sample policy, confirm with the supplier before launch. */
export function warrantyFor(categoryId: string): { months: number; label: string } {
  const monthsByCategory: Record<string, number> = {
    laptop: 12,
    mobile: 12,
    smart: 12,
    photography: 12,
    home: 12,
    audio: 6,
    gaming: 6,
    car: 6,
    chargers: 6,
    other: 6,
  }
  const months = monthsByCategory[categoryId] ?? 6
  return { months, label: `${months}-month warranty` }
}

export interface GeneratedReview {
  name: string
  location: string
  rating: number
  text: string
}

const reviewers = [
  { name: 'Tanvir Hasan', location: 'Dhaka' },
  { name: 'Nusrat Jahan', location: 'Chattogram' },
  { name: 'Rahim Uddin', location: 'Sylhet' },
  { name: 'Fatema Akter', location: 'Khulna' },
  { name: 'Sakib Rahman', location: 'Rajshahi' },
  { name: 'Ayesha Siddique', location: 'Barishal' },
  { name: 'Mehedi Hasan', location: 'Mymensingh' },
  { name: 'Priya Das', location: 'Rangpur' },
]

const reviewTexts = [
  'Very happy with this one. Genuine product, fast delivery and the packaging was excellent.',
  'Good value for money. It works exactly as described — would recommend it.',
  'Ordered on Cash on Delivery, received in two days. Support answered all my questions patiently.',
  'The build quality feels premium for the price. Using it daily and it has not let me down.',
  'Delivery was quick and the product matches the photos. Bought one for my brother too.',
  'Works perfectly out of the box. Setup took two minutes and everything is easy to use.',
]

const hash = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0)

/**
 * Deterministic per-product sample reviews — the same product always
 * shows the same three reviews, different products show different ones.
 * Replace with real reviews from the database in the data step.
 */
export function reviewsFor(product: Product): GeneratedReview[] {
  const h = hash(product.id)
  const ratings = [5, 5, 4]
  const shift = h % 3
  return [0, 1, 2].map((i) => {
    const reviewer = reviewers[(h + i * 3) % reviewers.length]
    return {
      ...reviewer,
      rating: ratings[(i + shift) % 3],
      text: reviewTexts[(h + i * 2) % reviewTexts.length].replace(
        'this one',
        `the ${product.name}`,
      ),
    }
  })
}

/** Plausible 5→1 star share (percent, sums to 100) derived from the average rating. */
export function ratingDistribution(rating: number): Array<{ stars: number; percent: number }> {
  const five = Math.min(85, Math.max(35, Math.round(50 + (rating - 4.5) * 55)))
  const four = Math.round((100 - five) * 0.6)
  const three = Math.round((100 - five - four) * 0.6)
  const two = Math.round((100 - five - four - three) * 0.6)
  const one = 100 - five - four - three - two
  return [
    { stars: 5, percent: five },
    { stars: 4, percent: four },
    { stars: 3, percent: three },
    { stars: 2, percent: two },
    { stars: 1, percent: one },
  ]
}
