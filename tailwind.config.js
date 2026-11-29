/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      // ── Al-Barakah Gadgets — official brand tokens ──────────────
      // Do not change these values without a brand decision.
      colors: {
        emerald: {
          deep: '#013024', // Deep Emerald Green — header / footer
          forest: '#075B3B', // Forest Green — primary buttons
        },
        gold: {
          DEFAULT: '#C99A2E', // Royal Gold
          light: '#E3C878',
          dark: '#A67C1B',
        },
        ivory: '#FDF9EE', // Warm Ivory — section backgrounds
        ink: '#252D27', // Dark Text
      },
      fontFamily: {
        display: ['Marcellus', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        // Softer, layered shadows — a luxury store's light, not a hard drop.
        card: '0 1px 2px rgba(1, 48, 36, 0.05), 0 10px 30px rgba(1, 48, 36, 0.07)',
        'card-hover': '0 2px 6px rgba(1, 48, 36, 0.06), 0 24px 48px rgba(1, 48, 36, 0.14)',
        gold: '0 10px 28px rgba(201, 154, 46, 0.28)',
        lux: '0 1px 2px rgba(1, 48, 36, 0.06), 0 24px 64px rgba(1, 48, 36, 0.16)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
}
