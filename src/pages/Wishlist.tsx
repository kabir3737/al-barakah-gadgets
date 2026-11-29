import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import ProductCard from '../components/ui/ProductCard'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import { getCatalogProducts } from '../lib/catalog'
import { useStore } from '../store/StoreContext'
import { usePageMeta } from '../lib/seo'

/** Wishlist page — every saved item, with Add All to Cart. */
export default function Wishlist() {
  usePageMeta('My Wishlist', 'Your saved gadgets at Al-Barakah Gadgets — everything you want, in one place.')
  const { wishlist, addToCart, showToast } = useStore()
  const items = getCatalogProducts().filter((p) => wishlist.includes(p.id))

  const addAll = () => {
    items.forEach((p) => addToCart(p))
    showToast(`${items.length} wishlist items added to cart`)
  }

  return (
    <main className="bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="My Wishlist"
          title="Saved For Later"
          subtitle={`${items.length} ${items.length === 1 ? 'item' : 'items'} saved — your wishlist is kept on this device.`}
        />
        {items.length === 0 ? (
          <div className="mx-auto mt-10 flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-gold/25 bg-ivory px-6 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
              <Heart className="h-7 w-7" />
            </span>
            <div>
              <p className="font-display text-2xl text-emerald-deep">Nothing saved yet</p>
              <p className="mt-1 text-sm text-ink/60">Tap the heart on any product to save it here.</p>
            </div>
            <Link to="/shop">
              <Button>Browse Products</Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 text-center">
              <Button onClick={addAll}>Add All to Cart</Button>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  )
}
