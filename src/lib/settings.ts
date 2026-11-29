/**
 * Website settings (Step 7) — contact info, social links, delivery
 * rules and homepage picks, managed from the admin dashboard.
 * Stored in localStorage until the Supabase settings table lands;
 * the admin settings page writes here and the store re-renders.
 */
export interface SiteSettings {
  phone: string
  email: string
  address: string
  facebook: string
  instagram: string
  youtube: string
  whatsapp: string
  freeDeliveryOver: number
  deliveryFee: number
  /** Delivery charge inside Dhaka (district = Dhaka). */
  insideDhakaFee: number
  /** Delivery charge outside Dhaka (every other district). */
  outsideDhakaFee: number
  /** Homepage featured products — empty means the built-in defaults. */
  featuredIds: string[]
  /** Homepage categories, in display order — empty means all of them. */
  homeCategoryIds: string[]
}

export type DeliveryZone = 'inside' | 'outside'

/** District "Dhaka" is inside Dhaka; everything else is outside. */
export function deliveryZoneFor(district: string): DeliveryZone {
  return district.trim().toLowerCase() === 'dhaka' ? 'inside' : 'outside'
}

export function deliveryFeeFor(zone: DeliveryZone, settings: SiteSettings): number {
  return zone === 'inside' ? settings.insideDhakaFee : settings.outsideDhakaFee
}

export const defaultSettings: SiteSettings = {
  phone: '+880 1703-129437',
  email: 'kabirhumaun3737@gmail.com',
  address: 'Rajshahi, Bangladesh',
  facebook: '#',
  instagram: '#',
  youtube: '#',
  whatsapp: '#',
  freeDeliveryOver: 3000,
  deliveryFee: 60,
  insideDhakaFee: 60,
  outsideDhakaFee: 120,
  featuredIds: [],
  homeCategoryIds: [],
}

const KEY = 'abg-settings'

export function getSettings(): SiteSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSettings
    return { ...defaultSettings, ...(JSON.parse(raw) as Partial<SiteSettings>) }
  } catch {
    return defaultSettings
  }
}

export function saveSettings(patch: Partial<SiteSettings>): SiteSettings {
  const next = { ...getSettings(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-settings-change'))
  return next
}
