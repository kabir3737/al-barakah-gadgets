import { useEffect, useRef } from 'react'
import { Mail, MapPin, Phone } from 'lucide-react'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { usePageMeta } from '../lib/seo'

/** Contact — Step 1 placeholder page. Form wiring arrives next. */
export default function Contact() {
  usePageMeta('Contact Us', 'Get in touch with Al-Barakah Gadgets — questions about products, orders or delivery.')

  // ── Contact reveal (2026-12-09): heading fades up, the three
  // contact cards pop in one by one, the form rises, and the send
  // button follows a beat later. Reduced-motion safe.
  const pageRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = pageRef.current
    if (!root) return
    const items = Array.from(root.querySelectorAll('.reveal'))
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            obs.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.15 },
    )
    items.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  return (
    <main ref={pageRef} className="bg-ivory py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="reveal reveal-up">
          <SectionHeading
            eyebrow="Contact"
            title="We Are Here To Help"
            subtitle="Questions about a product, an order, or delivery? Reach out — the working contact form arrives in the next step."
          />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Phone, label: 'Phone', value: '+880 1703-129437' },
            { icon: Mail, label: 'Email', value: 'kabirhumaun3737@gmail.com' },
            { icon: MapPin, label: 'Visit Us', value: 'Rajshahi, Bangladesh' },
          ].map(({ icon: Icon, label, value }, i) => (
            <div key={label} className="reveal reveal-scale rounded-2xl border border-emerald-deep/10 bg-white p-6 text-center shadow-card" style={{ transitionDelay: `${i * 100}ms` }}>
              <Icon className="mx-auto h-6 w-6 text-gold" />
              <p className="mt-3 font-bold text-emerald-deep">{label}</p>
              <p className="mt-1 text-sm text-ink/70">{value}</p>
            </div>
          ))}
        </div>
        <form
          className="reveal reveal-up mt-8 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-card sm:p-8"
          style={{ transitionDelay: '150ms' }}
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <input required placeholder="Your name" aria-label="Your name" className="rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
            <input required type="email" placeholder="Your email" aria-label="Your email" className="rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
          </div>
          <textarea required rows={4} placeholder="Your message" aria-label="Your message" className="mt-4 w-full rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
          <div className="reveal reveal-up" style={{ transitionDelay: '300ms' }}>
            <Button type="submit" className="mt-5 w-full sm:w-auto">Send Message</Button>
          </div>
        </form>
      </div>
    </main>
  )
}
