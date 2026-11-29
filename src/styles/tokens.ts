/**
 * Al-Barakah Gadgets — Global Design Tokens (Step 1)
 *
 * Single source of truth for the brand. Tailwind reads the same
 * values from tailwind.config.js; this file is for any code that
 * needs a colour / font / radius value in TypeScript.
 * Official palette — do not change without a brand decision.
 */
export const colors = {
  emeraldDeep: '#013024',
  emeraldForest: '#075B3B',
  gold: '#C99A2E',
  goldLight: '#E3C878',
  goldDark: '#A67C1B',
  ivory: '#FDF9EE',
  white: '#FFFFFF',
  ink: '#252D27',
} as const

export const brand = {
  name: 'Al-Barakah Gadgets',
  tagline: 'Technology with Blessings',
  secondaryTagline: 'Smart Gadgets | Better Life | With Barakah',
  // Official assets — original uploads, never redesigned or recolored.
  logo: './assets/logo.png',
  banner: './assets/banner.png',
  // Generated (Step 2) supporting photos — sample product photography,
  // replace with real product photos when they arrive.
  promoFlatLay: './assets/promo-flatlay.jpg',
} as const

export const fonts = {
  display: 'Marcellus, Georgia, serif',
  sans: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
} as const

export const radii = {
  card: '1rem',
  pill: '9999px',
} as const
