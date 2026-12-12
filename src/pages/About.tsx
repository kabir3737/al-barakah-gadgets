import { useEffect, useRef } from 'react'
import SectionHeading from '../components/ui/SectionHeading'
import { brand } from '../styles/tokens'
import { usePageMeta } from '../lib/seo'

/** About — Step 1 placeholder page, on-brand, ready to expand. */
export default function About() {
  usePageMeta('About Us', 'Al-Barakah Gadgets — Technology with Blessings. Genuine gadgets, honest prices, delivered with care across Bangladesh.')

  // ── About reveal (2026-12-09): logo settles from a soft zoom,
  // heading fades up a beat later. Same system as Home/Shop/Contact.
  // Reduced-motion safe (see .reveal in index.css).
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
    <main ref={pageRef} className="bg-white py-14">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <img
          src={brand.logo}
          alt="Al-Barakah Gadgets logo"
          width={1254}
          height={1254}
          className="reveal reveal-scale mx-auto h-32 w-32 object-contain"
        />
        <div className="reveal reveal-up mt-6" style={{ transitionDelay: '120ms' }}>
          <SectionHeading
            eyebrow="About Us"
            title="Technology with Blessings"
            subtitle="Al-Barakah Gadgets is your trusted gadget store. Smart Gadgets | Better Life | With Barakah — genuine products, honest prices, and service built on trust. Our full story, team and values will be added in the next step."
          />
        </div>
      </div>
    </main>
  )
}
