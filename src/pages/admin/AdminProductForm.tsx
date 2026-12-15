import { useMemo, useState } from 'react'
import { ChevronLeft, Loader2, Plus, Upload, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Product } from '../../data/products'
import { getCatalogBrands, getCatalogCategories, getCatalogProductById } from '../../lib/catalog'
import { newProductId, saveAdminProduct } from '../../lib/admin/data'
import { uploadProductImage } from '../../lib/admin/supabaseData'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Add / edit a product — /admin/products/new and /admin/products/:id/edit */
export default function AdminProductForm() {
  usePageMeta('Product Form — Admin', 'Add or edit a product in the Al-Barakah Gadgets catalogue.')
  const { id } = useParams<{ id: string }>()
  const isNew = id === 'new' || !id
  const existing = useMemo(() => (isNew ? undefined : getCatalogProductById(id as string)), [id, isNew])
  const { user, showToast } = useStore()
  const navigate = useNavigate()
  const categories = getCatalogCategories()
  const brands = getCatalogBrands()

  const [name, setName] = useState(existing?.name ?? '')
  const [brand, setBrand] = useState(existing?.brand ?? '')
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? categories[0]?.id ?? '')
  const [price, setPrice] = useState(String(existing?.price ?? ''))
  const [oldPrice, setOldPrice] = useState(existing?.oldPrice ? String(existing.oldPrice) : '')
  const [stock, setStock] = useState(String(existing?.stock ?? ''))
  const [description, setDescription] = useState(existing?.description ?? '')
  const [specs, setSpecs] = useState<Array<[string, string]>>(existing?.specs ?? [['', '']])
  const [image, setImage] = useState(existing?.image ?? '')
  const [featured, setFeatured] = useState(existing?.featured ?? false)
  const [isNewFlag, setIsNewFlag] = useState(existing?.isNew ?? false)
  const [isBestSeller, setIsBestSeller] = useState(existing?.isBestSeller ?? false)
  const [badge, setBadge] = useState<'New' | 'Best Seller' | 'Offer' | 'Trending' | 'Favourite' | ''>(existing?.badge ?? '')
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)

  if (!isNew && !existing) {
    return (
      <div className="rounded-3xl border border-gold/25 bg-white p-8 text-center shadow-card">
        <h1 className="font-display text-2xl text-emerald-deep">Product Not Found</h1>
        <Link to="/admin/products" className="mt-4 inline-block font-bold text-gold-dark hover:underline">Back to Products →</Link>
      </div>
    )
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      return
    }
    setUploading(true)
    setError(null)
    try {
      if (isSupabaseConfigured) {
        const url = await uploadProductImage(file)
        if (url) {
          setImage(url)
          showToast('Image uploaded to Supabase Storage')
          return
        }
        setError('Upload to Supabase failed — using a browser-stored image instead.')
      }
      if (file.size > 700 * 1024) {
        setError('This image is large (over 700 KB). In demo mode it is stored in this browser — connect Supabase Storage for real uploads.')
      }
      const reader = new FileReader()
      reader.onload = () => setImage(String(reader.result))
      reader.readAsDataURL(file)
    } finally {
      setUploading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const priceNum = Number(price)
    const oldNum = oldPrice ? Number(oldPrice) : undefined
    const stockNum = Number(stock)
    if (name.trim().length < 3) { setError('Please enter the product name.'); return }
    if (!brand.trim()) { setError('Please enter a brand.'); return }
    if (!categoryId) { setError('Please choose a category.'); return }
    if (!Number.isFinite(priceNum) || priceNum <= 0) { setError('Please enter a valid price.'); return }
    if (oldNum !== undefined && (!Number.isFinite(oldNum) || oldNum <= priceNum)) { setError('Discount price must be higher than the selling price.'); return }
    if (!Number.isInteger(stockNum) || stockNum < 0) { setError('Please enter the stock quantity (0 or more).'); return }
    if (description.trim().length < 10) { setError('Please write a short description (at least 10 characters).'); return }
    const category = categories.find((c) => c.id === categoryId)
    const cleanSpecs = specs.filter(([k, v]) => k.trim() && v.trim()).map(([k, v]) => [k.trim(), v.trim()] as [string, string])
    const product: Product = {
      id: existing?.id ?? newProductId(),
      name: name.trim(),
      brand: brand.trim(),
      categoryId,
      category: category?.name ?? '',
      price: priceNum,
      oldPrice: oldNum,
      rating: existing?.rating ?? 4.5,
      reviews: existing?.reviews ?? 0,
      stock: stockNum,
      sold: existing?.sold ?? 0,
      createdAt: existing?.createdAt ?? new Date().toISOString().slice(0, 10),
      badge: badge || undefined,
      featured,
      isNew: isNewFlag,
      isBestSeller,
      image: image || undefined,
      imageLabel: name.trim(),
      icon: category?.icon ?? 'package',
      description: description.trim(),
      specs: cleanSpecs,
    }
    setBusy(true)
    try {
      await saveAdminProduct(user, product)
      showToast(isNew ? 'Product added' : 'Product updated')
      navigate('/admin/products')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the product.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark hover:underline">
        <ChevronLeft className="h-4 w-4" /> Back to Products
      </Link>
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Product Management</p>
        <h1 className="mt-1 font-display text-3xl text-emerald-deep">{isNew ? 'Add Product' : 'Edit Product'}</h1>
      </div>

      <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
        {error ? (
          <p className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
        ) : null}
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="pf-name" className="mb-1.5 block text-sm font-bold text-emerald-deep">Product Name *</label>
            <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aurora Wireless Headphones" className={inputCls} />
          </div>
          <div>
            <label htmlFor="pf-brand" className="mb-1.5 block text-sm font-bold text-emerald-deep">Brand *</label>
            <input id="pf-brand" value={brand} onChange={(e) => setBrand(e.target.value)} list="pf-brands" placeholder="e.g. SoundMax" className={inputCls} />
            <datalist id="pf-brands">
              {brands.map((b) => (<option key={b} value={b} />))}
            </datalist>
          </div>
          <div>
            <label htmlFor="pf-category" className="mb-1.5 block text-sm font-bold text-emerald-deep">Category *</label>
            <select id="pf-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor="pf-price" className="mb-1.5 block text-sm font-bold text-emerald-deep">Price (৳) *</label>
            <input id="pf-price" type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="8990" className={inputCls} />
          </div>
          <div>
            <label htmlFor="pf-old" className="mb-1.5 block text-sm font-bold text-emerald-deep">Discount Price — list price (৳, optional)</label>
            <input id="pf-old" type="number" min={0} value={oldPrice} onChange={(e) => setOldPrice(e.target.value)} placeholder="11990" className={inputCls} />
            <p className="mt-1 text-xs text-ink/50">When set higher than the price, the shop shows a discount badge.</p>
          </div>
          <div>
            <label htmlFor="pf-stock" className="mb-1.5 block text-sm font-bold text-emerald-deep">Stock Quantity *</label>
            <input id="pf-stock" type="number" min={0} step={1} value={stock} onChange={(e) => setStock(e.target.value)} placeholder="18" className={inputCls} />
          </div>
          <div>
            <label htmlFor="pf-badge" className="mb-1.5 block text-sm font-bold text-emerald-deep">Badge</label>
            <select id="pf-badge" value={badge} onChange={(e) => setBadge(e.target.value as 'New' | 'Best Seller' | 'Offer' | 'Trending' | 'Favourite' | '')} className={inputCls}>
              <option value="">None</option>
              <option value="New">New</option>
              <option value="Best Seller">Best Seller</option>
              <option value="Offer">Offer</option>
              <option value="Trending">Trending</option>
              <option value="Favourite">Favourite</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="pf-desc" className="mb-1.5 block text-sm font-bold text-emerald-deep">Description *</label>
            <textarea id="pf-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="What makes this product worth buying?" className={`${inputCls} resize-none`} />
          </div>

          {/* Image */}
          <div className="md:col-span-2">
            <span className="mb-1.5 block text-sm font-bold text-emerald-deep">Product Image</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-ivory ring-1 ring-gold/30">
                {image ? <img src={image} alt="Product preview" width={1200} height={1200} className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center text-xs font-bold text-ink/40">No image</span>}
              </span>
              <div className="flex-1 space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-emerald-forest px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep">
                  <Upload className="h-4 w-4" /> {uploading ? 'Uploading…' : 'Upload Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                </label>
                <input
                  value={image.startsWith('data:') ? '' : image}
                  onChange={(e) => setImage(e.target.value)}
                  placeholder="…or paste an image URL"
                  className={inputCls}
                />
                <p className="text-xs text-ink/50">
                  {isSupabaseConfigured
                    ? 'Uploads go to Supabase Storage (product-images bucket).'
                    : 'Demo mode: images are stored in this browser only. Connect Supabase Storage for real uploads.'}
                </p>
              </div>
            </div>
          </div>

          {/* Specs */}
          <div className="md:col-span-2">
            <span className="mb-1.5 block text-sm font-bold text-emerald-deep">Specifications</span>
            <div className="space-y-2">
              {specs.map(([k, v], i) => (
                <div key={i} className="flex gap-2">
                  <input value={k} onChange={(e) => setSpecs((s) => s.map((row, j) => (j === i ? [e.target.value, row[1]] : row)))} placeholder="Label (e.g. Battery)" aria-label={`Specification ${i + 1} label`} className={inputCls} />
                  <input value={v} onChange={(e) => setSpecs((s) => s.map((row, j) => (j === i ? [row[0], e.target.value] : row)))} placeholder="Value (e.g. 40 hours)" aria-label={`Specification ${i + 1} value`} className={inputCls} />
                  <button type="button" onClick={() => setSpecs((s) => s.filter((_, j) => j !== i))} aria-label="Remove specification" className="shrink-0 rounded-full p-2.5 text-red-600 hover:bg-red-50">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setSpecs((s) => [...s, ['', '']])} className="flex items-center gap-1.5 rounded-full bg-ivory px-4 py-2 text-sm font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10">
                <Plus className="h-4 w-4" /> Add Specification
              </button>
            </div>
          </div>

          {/* Flags */}
          <div className="flex flex-wrap gap-5 md:col-span-2">
            {[
              { label: 'Featured on homepage', value: featured, set: setFeatured },
              { label: 'New Arrival', value: isNewFlag, set: setIsNewFlag },
              { label: 'Best Seller', value: isBestSeller, set: setIsBestSeller },
            ].map(({ label, value, set }) => (
              <label key={label} className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-emerald-deep">
                <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} className="h-4 w-4 accent-[#075B3B]" />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="mt-7 flex gap-3">
          <Button type="submit" size="lg" disabled={busy || uploading}>
            {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : isNew ? 'Add Product' : 'Save Changes'}
          </Button>
          <Link to="/admin/products">
            <Button variant="secondary" size="lg">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  )
}
