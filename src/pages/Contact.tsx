import { Mail, MapPin, Phone } from 'lucide-react'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { usePageMeta } from '../lib/seo'

/** Contact — Step 1 placeholder page. Form wiring arrives next. */
export default function Contact() {
  usePageMeta('Contact Us', 'Get in touch with Al-Barakah Gadgets — questions about products, orders or delivery.')
  return (
    <main className="bg-ivory py-14">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Contact"
          title="We Are Here To Help"
          subtitle="Questions about a product, an order, or delivery? Reach out — the working contact form arrives in the next step."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Phone, label: 'Phone', value: '+880 1703-129437' },
            { icon: Mail, label: 'Email', value: 'kabirhumaun3737@gmail.com' },
            { icon: MapPin, label: 'Visit Us', value: 'Rajshahi, Bangladesh' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-2xl border border-emerald-deep/10 bg-white p-6 text-center shadow-card">
              <Icon className="mx-auto h-6 w-6 text-gold" />
              <p className="mt-3 font-bold text-emerald-deep">{label}</p>
              <p className="mt-1 text-sm text-ink/70">{value}</p>
            </div>
          ))}
        </div>
        <form
          className="mt-8 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-card sm:p-8"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <input required placeholder="Your name" aria-label="Your name" className="rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
            <input required type="email" placeholder="Your email" aria-label="Your email" className="rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
          </div>
          <textarea required rows={4} placeholder="Your message" aria-label="Your message" className="mt-4 w-full rounded-xl border border-emerald-deep/15 px-4 py-3 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30" />
          <Button type="submit" className="mt-5 w-full sm:w-auto">Send Message</Button>
        </form>
      </div>
    </main>
  )
}
