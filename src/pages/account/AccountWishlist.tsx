import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import ProductCard from '../../components/ui/ProductCard'
import { getCatalogProducts } from '../../lib/catalog'
import { useStore } from '../../store/StoreContext'
import { usePageMeta } from '../../lib/seo'

/** Wishlist inside the account area — /account/wishlist */
export default function AccountWishlist() {
  usePageMeta('My Wishlist', 'Your saved gadgets at Al-Barakah Gadgets.')
  const { wishlist } = useStore()
  const items = getCatalogProducts().filter((p) => wishlist.includes(p.id))

  return (
    <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl text-emerald-deep">My Wishlist</h2>
      <p className="mt-1 text-sm text-ink/60">Items you saved for later — add them to your cart anytime.</p>
      {items.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl bg-ivory px-5 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
            <Heart className="h-7 w-7" />
          </span>
          <p className="font-bold text-emerald-deep">Your wishlist is empty</p>
          <p className="text-sm text-ink/60">Tap the heart on any product to save it here.</p>
          <Link to="/shop" className="mt-2 rounded-full bg-emerald-forest px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  )
}
