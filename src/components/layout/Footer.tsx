import { Clock, Facebook, Instagram, Mail, MapPin, MessageCircle, Phone, ShieldCheck, Truck, Youtube } from 'lucide-react'
import { Link } from 'react-router-dom'
import { paymentMethods } from '../../data/products'
import { getCatalogCategories } from '../../lib/catalog'
import { useBrandAssets } from '../../lib/brand'
import { brand } from '../../styles/tokens'
import { useStore } from '../../store/StoreContext'

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'Shop', to: '/shop' },
  { label: 'New Arrivals', to: '/new-arrivals' },
  { label: 'Best Sellers', to: '/best-sellers' },
  { label: 'Special Offers', to: '/offers' },
  { label: 'About Us', to: '/about' },
  { label: 'Contact Us', to: '/contact' },
]

export default function Footer() {
  const { settings } = useStore()
  const { logo } = useBrandAssets()
  const categories = getCatalogCategories()
  const socials = [
    { icon: Facebook, label: 'Facebook', href: settings.facebook },
    { icon: Instagram, label: 'Instagram', href: settings.instagram },
    { icon: Youtube, label: 'YouTube', href: settings.youtube },
    { icon: MessageCircle, label: 'WhatsApp', href: settings.whatsapp },
  ]
  return (
    <footer className="bg-emerald-deep text-white/80">
      {/* One subtle gold diamond divider — the only geometric ornament here. */}
      <div aria-hidden="true" className="mx-auto flex max-w-7xl items-center gap-4 px-4 pt-7 sm:px-6">
        <span className="h-px flex-1 bg-gold/25" />
        <span className="text-sm text-gold">✦</span>
        <span className="h-px flex-1 bg-gold/25" />
      </div>

      {/* Trust strip */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:grid-cols-3 sm:px-6">
          {[
            { icon: Truck, title: 'Fast Delivery', text: 'Across the country, tracked' },
            { icon: ShieldCheck, title: 'Genuine Products', text: '100% authentic and quality checked' },
            { icon: Phone, title: 'Friendly Support', text: 'Here to help, every day' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-gold-light ring-1 ring-gold/40">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-bold text-white">{title}</p>
                <p className="text-sm text-white/60">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {/* Brand */}
        <div>
          <Link to="/" className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-gold/50">
              <img src={logo} alt="Al-Barakah Gadgets logo" width={1254} height={1254} className="h-11 w-11 object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-lg text-white">AL-BARAKAH</span>
              <span className="block text-[11px] font-bold uppercase tracking-[0.35em] text-gold-light">Gadgets</span>
            </span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed">
            {brand.tagline}. {brand.secondaryTagline}. Your trusted gadget
            store — genuine products, honest prices, and service built on trust.
          </p>
          <div className="mt-5 flex gap-2">
            {socials.map(({ icon: Icon, label, href }) => (
              <a key={label} href={href} aria-label={label} title={label} className="rounded-full bg-white/10 p-2.5 text-white transition hover:bg-gold hover:text-white">
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        {/* Quick Links */}
        <nav aria-label="Quick links">
          <h3 className="font-display text-lg tracking-wide text-gold-light">Quick Links</h3>
          <div className="mt-3 h-px w-10 bg-gold/60" aria-hidden="true" />
          <ul className="mt-4 space-y-2.5 text-sm">
            {quickLinks.map((l) => (
              <li key={l.label}>
                <Link to={l.to} className="inline-block transition hover:translate-x-1 hover:text-gold-light">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Categories */}
        <nav aria-label="Product categories">
          <h3 className="font-display text-lg tracking-wide text-gold-light">Categories</h3>
          <div className="mt-3 h-px w-10 bg-gold/60" aria-hidden="true" />
          <ul className="mt-4 space-y-2.5 text-sm">
            {categories.map((c) => (
              <li key={c.id}>
                <Link to={`/shop/category/${c.id}`} className="inline-block transition hover:translate-x-1 hover:text-gold-light">{c.name}</Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Contact */}
        <div>
          <h3 className="font-display text-lg tracking-wide text-gold-light">Get in Touch</h3>
          <div className="mt-3 h-px w-10 bg-gold/60" aria-hidden="true" />
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {settings.address}</li>
            <li className="flex items-start gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {settings.phone}</li>
            <li className="flex items-start gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {settings.email}</li>
            <li className="flex items-start gap-2.5"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> Sat – Thu: 10:00 AM – 9:00 PM</li>
          </ul>
          <p className="mt-4 text-xs text-white/50">Manage the address, phone, email and social links from Admin → Settings.</p>
        </div>
      </div>

      {/* Payment methods */}
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-3 px-4 py-5 sm:flex-row sm:justify-between sm:px-6">
          <p className="text-sm font-semibold text-white/70">We accept:</p>
          <div className="flex flex-wrap justify-center gap-2">
            {paymentMethods.map((m) => (
              <span key={m} className="rounded-full border border-gold/40 bg-white/5 px-3 py-1 text-xs font-bold text-gold-light">
                {m}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-white/60 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Al-Barakah Gadgets. All rights reserved.</p>
          <p>Technology with Blessings</p>
        </div>
      </div>
    </footer>
  )
}
