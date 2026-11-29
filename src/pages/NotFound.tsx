import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { usePageMeta } from '../lib/seo'

export default function NotFound() {
  usePageMeta('Page Not Found', 'The page you are looking for does not exist at Al-Barakah Gadgets.')
  return (
    <main className="bg-white py-20">
      <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
        <SectionHeading eyebrow="404" title="Page Not Found" subtitle="The page you are looking for does not exist or has moved." />
        <div className="mt-8">
          <Link to="/"><Button>Back to Home</Button></Link>
        </div>
      </div>
    </main>
  )
}
