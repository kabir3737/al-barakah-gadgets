/**
 * Sample catalogue (Step 3 — complete Shop + product details).
 * Prices are in Bangladeshi Taka (BDT, ৳).
 *
 * These are clearly SAMPLE products so the design can be reviewed
 * end-to-end. Replace with real products (or Supabase rows) in the
 * next step — the shape below is the contract.
 *
 * Photos: 7 products use generated sample photos; the rest use the
 * premium emerald/gold placeholder tile until real product photos
 * arrive — set `image` to the photo path and the card switches
 * automatically.
 */
export interface Category {
  id: string
  name: string
  tagline: string
  icon: string // lucide icon key, resolved in src/lib/icons.ts
  image?: string // optional representative photo
}

export interface Product {
  id: string
  name: string
  brand: string
  categoryId: string
  category: string
  price: number // BDT
  oldPrice?: number // BDT — when set, a discount badge is computed
  rating: number
  reviews: number
  stock: number // 0 = out of stock
  sold: number // units sold — drives "Most Popular" sorting
  createdAt: string // ISO date — drives "Newest" sorting
  badge?: 'New' | 'Best Seller' | 'Offer' | 'Trending' | 'Favourite'
  featured?: boolean
  isNew?: boolean
  isBestSeller?: boolean
  image?: string // local photo under ./assets/ — omit for placeholder tile
  imageLabel: string // fallback tile label
  icon: string // lucide icon key for the placeholder tile
  description: string
  specs: Array<[string, string]>
}

export const categories: Category[] = [
  { id: 'mobile', name: 'Mobile & Accessories', tagline: 'Phones, cases & more', icon: 'smartphone', image: './assets/category-mobile.jpg' },
  { id: 'laptop', name: 'Laptop & Computer', tagline: 'Work & play, faster', icon: 'laptop', image: './assets/product-laptop.jpg' },
  { id: 'audio', name: 'Audio & Headphones', tagline: 'Sound that inspires', icon: 'headphones', image: './assets/product-headphones.jpg' },
  { id: 'chargers', name: 'Chargers & Cables', tagline: 'Power, anywhere', icon: 'plug', image: './assets/category-chargers.jpg' },
  { id: 'smart', name: 'Smart Devices', tagline: 'Watches & wearables', icon: 'watch', image: './assets/product-smartwatch.jpg' },
  { id: 'home', name: 'Home Appliances', tagline: 'Comfort for home', icon: 'home', image: './assets/category-home.jpg' },
  { id: 'gaming', name: 'Gaming Accessories', tagline: 'Play to win', icon: 'gamepad', image: './assets/category-gaming.jpg' },
  { id: 'photography', name: 'Photography Gadgets', tagline: 'Capture every moment', icon: 'camera', image: './assets/product-action-camera.jpg' },
  { id: 'car', name: 'Car Gadgets', tagline: 'Smarter drives', icon: 'car', image: './assets/category-car.jpg' },
  { id: 'other', name: 'Other Electronics', tagline: 'Smart extras for life', icon: 'package', image: './assets/product-projector.jpg' },
]

export const products: Product[] = [
  { id: 'p25', name: 'Plextone RX3 PLUS Wired Gaming Earphone', brand: 'Plextone', categoryId: 'gaming', category: 'Gaming Accessories', price: 1199, oldPrice: 1300, rating: 5, reviews: 113, stock: 50, sold: 0, createdAt: '2026-12-15', badge: 'Favourite', featured: true, image: './assets/product-rx3-plus.jpg', imageLabel: 'RX3 Plus Earphone', icon: 'headphones',
    description: 'The Plextone RX3 PLUS is a versatile in-ear gaming headset designed for cross-platform compatibility and high-fidelity communication. It features a unique dual-microphone system and a durable, reinforced wire, making it a reliable choice for mobile and console gaming.',
    specs: [['Lighting', 'RGB lighting for gamers'], ['Microphone', 'Dual-microphone system'], ['Cable', 'Durable reinforced wire'], ['Compatibility', 'Mobile Phone / PC / PS5 / iPad Pro']] },
  { id: 'p24', name: 'K8 Wireless Earbuds', brand: 'K8', categoryId: 'audio', category: 'Audio & Headphones', price: 499, oldPrice: 560, rating: 5, reviews: 45, stock: 50, sold: 0, createdAt: '2026-12-13', badge: 'Trending', featured: true, image: './assets/product-k8-earbuds-closed.jpg', imageLabel: 'K8 Earbuds', icon: 'headphones',
    description: 'True wireless (TWS) earbuds with high-fidelity stereo bass, smart touch controls and an HD microphone for clear calls. The digital display case shows the remaining charge at a glance, and the ergonomic sport design stays comfortable through long listening sessions.',
    specs: [['Sound', 'High-fidelity stereo bass'], ['Battery', 'Ultra-long battery life'], ['Case', 'Digital power display'], ['Controls', 'Smart touch controls']] },
  { id: 'p23', name: 'XG88 Pro Wireless Bluetooth Smart Sunglasses with Hands-Free Calling & Music Playback', brand: 'XG88', categoryId: 'smart', category: 'Smart Devices', price: 999, oldPrice: 1200, rating: 5, reviews: 78, stock: 50, sold: 0, createdAt: '2026-12-12', badge: 'Trending', featured: true, image: './assets/product-smart-sunglasses.jpg', imageLabel: 'Smart Sunglasses', icon: 'sunglasses',
    description: 'Bluetooth 5.3 smart sunglasses with hands-free calling and wireless music playback built into the frame. Lightweight black wayfarer design with long battery life — take calls and enjoy your music without reaching for your phone.',
    specs: [['Bluetooth', '5.3'], ['Calling', 'Hands-free calls'], ['Music', 'Wireless playback'], ['Battery', 'Long battery life']] },
  { id: 'p1', name: 'Aurora Wireless Headphones', brand: 'SoundMax', categoryId: 'audio', category: 'Audio & Headphones', price: 8990, oldPrice: 11990, rating: 4.8, reviews: 214, stock: 18, sold: 1240, createdAt: '2026-10-28', badge: 'Best Seller', featured: true, isBestSeller: true, image: './assets/product-headphones.jpg', imageLabel: 'Headphones', icon: 'headphones',
    description: 'Premium over-ear headphones with active noise cancellation, deep bass and 40 hours of playtime. Soft leather cushions make long listening sessions comfortable.',
    specs: [['Driver', '40mm dynamic'], ['Battery', '40 hours (ANC on)'], ['Bluetooth', '5.3, multipoint'], ['Weight', '254 g']] },
  { id: 'p2', name: 'Smart Watch Series X', brand: 'Nexa', categoryId: 'smart', category: 'Smart Devices', price: 14999, oldPrice: 17999, rating: 4.7, reviews: 158, stock: 12, sold: 860, createdAt: '2026-11-24', badge: 'New', featured: true, isNew: true, image: './assets/product-smartwatch.jpg', imageLabel: 'Smart Watch', icon: 'watch',
    description: 'A bright AMOLED smartwatch with heart-rate and sleep tracking, 100+ sport modes and 10 days of battery. Pairs with Android and iPhone.',
    specs: [['Display', '1.43" AMOLED'], ['Battery', 'Up to 10 days'], ['Water resistance', '5 ATM'], ['Sensors', 'Heart rate, SpO2, sleep']] },
  { id: 'p3', name: 'UltraBook Air 14"', brand: 'TechNova', categoryId: 'laptop', category: 'Laptop & Computer', price: 89500, oldPrice: 99500, rating: 4.9, reviews: 92, stock: 6, sold: 340, createdAt: '2026-11-05', featured: true, image: './assets/product-laptop.jpg', imageLabel: 'Laptop', icon: 'laptop',
    description: 'Feather-light 14-inch laptop with a sharp 2K display, fast SSD storage and all-day battery — built for work, study and creators on the move.',
    specs: [['Display', '14" 2K IPS'], ['RAM / Storage', '16 GB / 512 GB SSD'], ['Battery', 'Up to 16 hours'], ['Weight', '1.28 kg']] },
  { id: 'p4', name: '65W GaN Fast Charger', brand: 'VoltEdge', categoryId: 'chargers', category: 'Chargers & Cables', price: 2890, oldPrice: 3890, rating: 4.9, reviews: 486, stock: 45, sold: 2150, createdAt: '2026-10-15', badge: 'Offer', featured: true, isBestSeller: true, image: './assets/product-gan-charger.jpg', imageLabel: 'Charger', icon: 'plug',
    description: 'Compact GaN charger that fast-charges a laptop and a phone at the same time. Two USB-C ports plus one USB-A, with overheat protection.',
    specs: [['Output', '65W total'], ['Ports', '2× USB-C, 1× USB-A'], ['Technology', 'GaN II'], ['In the box', 'Charger, 1m USB-C cable']] },
  { id: 'p5', name: 'True Wireless Earbuds Pro', brand: 'SoundMax', categoryId: 'audio', category: 'Audio & Headphones', price: 5490, oldPrice: 6990, rating: 4.6, reviews: 341, stock: 28, sold: 980, createdAt: '2026-10-30', featured: true, image: './assets/product-earbuds-pro.jpg', imageLabel: 'Earbuds', icon: 'headphones',
    description: 'Pocket-sized earbuds with punchy sound, clear calls and wireless charging. Up to 30 hours total with the case.',
    specs: [['Driver', '11mm dynamic'], ['Battery', '8h + 22h case'], ['Bluetooth', '5.3'], ['Water resistance', 'IPX5']] },
  { id: 'p6', name: '20,000mAh Power Bank', brand: 'VoltEdge', categoryId: 'chargers', category: 'Chargers & Cables', price: 3850, oldPrice: 4850, rating: 4.8, reviews: 273, stock: 33, sold: 1430, createdAt: '2026-10-20', featured: true, isBestSeller: true, image: './assets/product-power-bank.jpg', imageLabel: 'Power Bank', icon: 'battery',
    description: 'High-capacity power bank with 22.5W fast charging, a digital display and three outputs — enough for a phone, earbuds and a watch.',
    specs: [['Capacity', '20,000 mAh'], ['Output', '22.5W fast charge'], ['Ports', '2× USB-C, 1× USB-A'], ['Display', 'LED percentage']] },
  { id: 'p7', name: 'Smartphone Stand & Kit', brand: 'Nexa', categoryId: 'mobile', category: 'Mobile & Accessories', price: 1890, rating: 4.5, reviews: 118, stock: 50, sold: 410, createdAt: '2026-11-02', featured: true, image: './assets/product-phone-stand.jpg', imageLabel: 'Accessories', icon: 'smartphone',
    description: 'Adjustable aluminium phone stand with a cleaning kit and cable organiser — a tidy desk companion for calls, videos and charging.',
    specs: [['Material', 'Aluminium alloy'], ['Adjustable', '0–90° angle'], ['Fits', '4.7"–7" phones'], ['In the box', 'Stand, cloth, clips']] },
  { id: 'p8', name: 'Smart Home Hub Mini', brand: 'HomeEase', categoryId: 'home', category: 'Home Appliances', price: 6890, rating: 4.7, reviews: 87, stock: 15, sold: 290, createdAt: '2026-11-21', badge: 'New', featured: true, isNew: true, image: './assets/product-smart-hub.jpg', imageLabel: 'Smart Home', icon: 'home',
    description: 'A compact voice-controlled hub that connects your lights, fans and plugs. Set routines, timers and scenes from one app.',
    specs: [['Voice', 'Built-in assistant'], ['Connectivity', 'Wi-Fi, Bluetooth, Zigbee'], ['Power', 'USB-C, 5W'], ['App', 'Android & iOS']] },
  { id: 'p9', name: 'Pro Gaming Headset RGB', brand: 'GameZone', categoryId: 'gaming', category: 'Gaming Accessories', price: 7499, oldPrice: 9499, rating: 4.8, reviews: 96, stock: 20, sold: 370, createdAt: '2026-11-23', badge: 'New', isNew: true, image: './assets/product-gaming-headset.jpg', imageLabel: 'Gaming Headset', icon: 'gamepad',
    description: 'Immersive 7.1 surround headset with glowing RGB rings, a clear detachable mic and memory-foam earcups for long sessions.',
    specs: [['Driver', '50mm'], ['Sound', '7.1 virtual surround'], ['Mic', 'Detachable, noise-cancelling'], ['Connection', 'USB + 3.5mm']] },
  { id: 'p10', name: 'Mechanical Gaming Keyboard', brand: 'GameZone', categoryId: 'gaming', category: 'Gaming Accessories', price: 6299, rating: 4.7, reviews: 74, stock: 16, sold: 310, createdAt: '2026-11-19', badge: 'New', isNew: true, image: './assets/product-gaming-keyboard.jpg', imageLabel: 'Keyboard', icon: 'keyboard',
    description: 'Responsive mechanical keyboard with hot-swappable switches, per-key RGB and a solid aluminium frame — built for play and for work.',
    specs: [['Switches', 'Hot-swappable, tactile'], ['Layout', '87-key TKL'], ['Backlight', 'Per-key RGB'], ['Connection', 'USB-C, wired']] },
  { id: 'p11', name: 'Car Charger + Mount Combo', brand: 'DriveMax', categoryId: 'car', category: 'Car Gadgets', price: 2499, oldPrice: 3299, rating: 4.6, reviews: 189, stock: 26, sold: 690, createdAt: '2026-10-25', badge: 'Best Seller', isBestSeller: true, image: './assets/product-car-charger.jpg', imageLabel: 'Car Kit', icon: 'car',
    description: 'A 30W dual-port car charger paired with a strong magnetic phone mount — charge fast and navigate safely on every drive.',
    specs: [['Output', '30W (USB-C + USB-A)'], ['Mount', 'Magnetic, 360°'], ['Fits', 'Dashboard & vent'], ['Cable', '1m USB-C included']] },
  { id: 'p12', name: 'Wireless Gaming Mouse', brand: 'GameZone', categoryId: 'gaming', category: 'Gaming Accessories', price: 3299, rating: 4.8, reviews: 203, stock: 31, sold: 540, createdAt: '2026-11-01', badge: 'Best Seller', isBestSeller: true, image: './assets/product-gaming-mouse.jpg', imageLabel: 'Gaming Mouse', icon: 'mouse',
    description: 'Lightweight wireless gaming mouse with a precise sensor, 70 hours of battery and six programmable buttons.',
    specs: [['Sensor', '26,000 DPI optical'], ['Battery', 'Up to 70 hours'], ['Weight', '68 g'], ['Connection', '2.4 GHz + Bluetooth']] },
  { id: 'p13', name: 'Smartphone Gimbal Stabilizer', brand: 'TechNova', categoryId: 'mobile', category: 'Mobile & Accessories', price: 12499, oldPrice: 14999, rating: 4.7, reviews: 63, stock: 14, sold: 210, createdAt: '2026-11-26', badge: 'New', isNew: true, image: './assets/product-gimbal.jpg', imageLabel: 'Gimbal', icon: 'smartphone',
    description: 'Three-axis gimbal that turns shaky phone videos into smooth, cinematic shots. Foldable, with face tracking and gesture control.',
    specs: [['Axes', '3-axis stabilisation'], ['Battery', 'Up to 15 hours'], ['Payload', 'Up to 300 g'], ['App', 'Tracking & templates']] },
  { id: 'p14', name: '4K Action Camera', brand: 'PixelPro', categoryId: 'photography', category: 'Photography Gadgets', price: 18999, oldPrice: 21999, rating: 4.8, reviews: 88, stock: 9, sold: 320, createdAt: '2026-11-25', badge: 'New', isNew: true, image: './assets/product-action-camera.jpg', imageLabel: 'Action Camera', icon: 'camera',
    description: 'Rugged 4K/60 action camera with flow-state stabilisation, waterproof to 10m and a front-facing screen for vlogging.',
    specs: [['Video', '4K/60fps'], ['Stabilisation', 'Flow-state, horizon lock'], ['Waterproof', '10 m (no case)'], ['Battery', 'Up to 150 min']] },
  { id: 'p15', name: 'LED Ring Light Pro 18"', brand: 'PixelPro', categoryId: 'photography', category: 'Photography Gadgets', price: 4299, rating: 4.6, reviews: 142, stock: 25, sold: 540, createdAt: '2026-11-20', image: './assets/product-ring-light.jpg', imageLabel: 'Ring Light', icon: 'camera',
    description: '18-inch ring light with adjustable colour temperature, a phone holder and a tall tripod — perfect for videos, lives and photos.',
    specs: [['Diameter', '18 inch'], ['Colour temp', '3200–5600K'], ['Tripod', 'Up to 210 cm'], ['Power', 'USB, 3 light modes']] },
  { id: 'p16', name: 'Mini Portable Projector', brand: 'TechNova', categoryId: 'other', category: 'Other Electronics', price: 24999, oldPrice: 29999, rating: 4.5, reviews: 41, stock: 0, sold: 180, createdAt: '2026-11-18', image: './assets/product-projector.jpg', imageLabel: 'Projector', icon: 'package',
    description: 'Pocket-sized projector with a bright 1080p picture, built-in speakers and screen mirroring — movie nights anywhere, no TV needed.',
    specs: [['Resolution', '1080p Full HD'], ['Brightness', '300 ANSI lumens'], ['Projection', 'Up to 120 inch'], ['Connectivity', 'Wi-Fi, HDMI, USB']] },
  { id: 'p17', name: 'Digital Smart Alarm Clock', brand: 'HomeEase', categoryId: 'other', category: 'Other Electronics', price: 2199, rating: 4.4, reviews: 57, stock: 30, sold: 390, createdAt: '2026-11-15', image: './assets/product-alarm-clock.jpg', imageLabel: 'Alarm Clock', icon: 'package',
    description: 'A clear LED alarm clock with a large display, USB charging port, temperature display and a gentle sunrise wake-up light.',
    specs: [['Display', 'Large LED, dimmable'], ['Alarms', 'Dual, with snooze'], ['Charging', '1× USB-A port'], ['Extras', 'Temperature display']] },
  { id: 'p18', name: 'Wireless CarPlay Adapter', brand: 'DriveMax', categoryId: 'car', category: 'Car Gadgets', price: 5999, oldPrice: 6999, rating: 4.7, reviews: 112, stock: 18, sold: 430, createdAt: '2026-11-22', image: './assets/product-carplay-adapter.jpg', imageLabel: 'CarPlay Adapter', icon: 'car',
    description: 'Turn your wired CarPlay or Android Auto into wireless. Plug it in once and your phone connects automatically every drive.',
    specs: [['Works with', 'CarPlay & Android Auto'], ['Connection', 'Wi-Fi + Bluetooth'], ['Setup', 'Plug and play'], ['Updates', 'OTA firmware']] },
  { id: 'p19', name: 'Robot Vacuum Mini', brand: 'HomeEase', categoryId: 'home', category: 'Home Appliances', price: 21999, oldPrice: 24999, rating: 4.6, reviews: 76, stock: 7, sold: 260, createdAt: '2026-11-27', badge: 'New', isNew: true, image: './assets/product-robot-vacuum.jpg', imageLabel: 'Robot Vacuum', icon: 'home',
    description: 'A slim robot vacuum that sweeps and mops, maps your home and returns to charge by itself. Control it from the app or by voice.',
    specs: [['Suction', '2700 Pa'], ['Battery', 'Up to 120 min'], ['Features', 'Vacuum + mop'], ['Control', 'App & voice']] },
  { id: 'p20', name: 'Noise-Cancelling Earbuds Lite', brand: 'SoundMax', categoryId: 'audio', category: 'Audio & Headphones', price: 3999, oldPrice: 4999, rating: 4.5, reviews: 298, stock: 0, sold: 610, createdAt: '2026-11-10', badge: 'Best Seller', isBestSeller: true, image: './assets/product-earbuds-lite.jpg', imageLabel: 'Earbuds Lite', icon: 'headphones',
    description: 'Everyday noise-cancelling earbuds with clear sound, long battery and a comfortable fit — great value for daily use.',
    specs: [['ANC', 'Hybrid, -35dB'], ['Battery', '6h + 18h case'], ['Bluetooth', '5.3'], ['Water resistance', 'IPX4']] },
  { id: 'p21', name: 'Laptop Stand Pro (Aluminium)', brand: 'VoltEdge', categoryId: 'laptop', category: 'Laptop & Computer', price: 2499, rating: 4.8, reviews: 203, stock: 40, sold: 720, createdAt: '2026-11-12', badge: 'Best Seller', isBestSeller: true, image: './assets/product-laptop-stand.jpg', imageLabel: 'Laptop Stand', icon: 'laptop',
    description: 'Sturdy aluminium laptop stand with six height levels and a cooling-friendly open design — better posture, cooler laptop.',
    specs: [['Material', 'Aluminium alloy'], ['Heights', '6 levels'], ['Fits', '11"–17" laptops'], ['Load', 'Up to 10 kg']] },
  { id: 'p22', name: 'USB-C Hub 7-in-1', brand: 'VoltEdge', categoryId: 'chargers', category: 'Chargers & Cables', price: 3499, oldPrice: 4299, rating: 4.7, reviews: 167, stock: 22, sold: 480, createdAt: '2026-11-08', image: './assets/product-usb-hub.jpg', imageLabel: 'USB-C Hub', icon: 'plug',
    description: 'One hub for everything: 4K HDMI, two USB-A ports, SD/microSD readers and 100W pass-through charging for your laptop.',
    specs: [['Ports', '7-in-1'], ['Video', '4K@30Hz HDMI'], ['Charging', '100W pass-through'], ['Data', 'USB 3.0, 5 Gbps']] },
]

export interface Testimonial {
  name: string
  location: string
  text: string
  rating: number
  product: string
}

/** SAMPLE testimonials — replace with real customer feedback before launch. */
export const testimonials: Testimonial[] = [
  { name: 'Tanvir Hasan', location: 'Dhaka', text: 'Ordered the wireless headphones on Monday, delivered on Wednesday. Genuine product, beautiful packaging, and the sound quality is excellent for the price.', rating: 5, product: 'Aurora Wireless Headphones' },
  { name: 'Nusrat Jahan', location: 'Chattogram', text: 'I was worried about buying a smartwatch online, but the team helped me choose on WhatsApp and the watch is exactly as described. Very trustworthy shop.', rating: 5, product: 'Smart Watch Series X' },
  { name: 'Rahim Uddin', location: 'Sylhet', text: 'The GaN charger charges my laptop and phone together and the build feels premium. Cash on delivery made it easy, and support replied within minutes.', rating: 5, product: '65W GaN Fast Charger' },
  { name: 'Fatema Akter', location: 'Khulna', text: 'Bought a power bank and earbuds for my family. Both are original, prices were lower than the local market, and delivery was fast and well packed.', rating: 4, product: 'True Wireless Earbuds Pro' },
]

export const paymentMethods = ['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard', 'Cash on Delivery']

export const FREE_DELIVERY_OVER = 3000
export const DELIVERY_FEE = 70

export const formatPrice = (n: number) => `৳${n.toLocaleString('en-US')}`

export const discountPercent = (p: Product): number | null =>
  p.oldPrice && p.oldPrice > p.price
    ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100)
    : null

export const countByCategory = (categoryId: string) =>
  products.filter((p) => p.categoryId === categoryId).length

export const brands: string[] = [...new Set(products.map((p) => p.brand))].sort()

export const brandCount = (brand: string) =>
  products.filter((p) => p.brand === brand).length

export const minPrice = Math.min(...products.map((p) => p.price))
export const maxPrice = Math.max(...products.map((p) => p.price))

export const getProductById = (id: string): Product | undefined =>
  products.find((p) => p.id === id)
