import SectionHeading from '../components/ui/SectionHeading'
import { brand } from '../styles/tokens'
import { usePageMeta } from '../lib/seo'

/** About — Step 1 placeholder page, on-brand, ready to expand. */
export default function About() {
  usePageMeta('About Us', 'Al-Barakah Gadgets — Technology with Blessings. Genuine gadgets, honest prices, delivered with care across Bangladesh.')
  return (
    <main className="bg-white py-14">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
        <img
          src={brand.logo}
          alt="Al-Barakah Gadgets logo"
          width={1254}
          height={1254}
          className="mx-auto h-32 w-32 object-contain"
        />
        <div className="mt-6">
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
