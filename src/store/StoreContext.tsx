import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Product } from '../data/products'
import { getCatalogProducts, loadRemoteCatalog } from '../lib/catalog'
import { getSettings, saveSettings, type SiteSettings } from '../lib/settings'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  addWishlistRow,
  fetchStoreSettings,
  fetchWishlistIds,
  isRemoteReady,
  removeWishlistRow,
  upsertSettingsRow,
} from '../lib/supabaseDb'
import {
  getSessionUser,
  onAuthChange,
  signIn as authSignIn,
  signOut as authSignOut,
  signUp as authSignUp,
  updateProfile as authUpdateProfile,
  type AuthResult,
  type AuthUser,
  type SignUpData,
} from '../lib/auth'

export interface CartItem {
  productId: string
  qty: number
}

interface StoreValue {
  cart: CartItem[]
  cartCount: number
  cartSubtotal: number
  addToCart: (product: Product, qty?: number) => void
  removeFromCart: (productId: string) => void
  setQty: (productId: string, qty: number) => void
  clearCart: () => void
  isInCart: (productId: string) => boolean
  qtyInCart: (productId: string) => number
  wishlist: string[]
  toggleWishlist: (product: Product) => void
  isWishlisted: (productId: string) => boolean
  wishlistCount: number
  isCartOpen: boolean
  openCart: () => void
  closeCart: () => void
  toast: string | null
  showToast: (message: string) => void
  /** Website settings (contact, social, delivery rules, homepage picks). */
  settings: SiteSettings
  updateSettings: (patch: Partial<SiteSettings>) => Promise<void>
  /** Signed-in customer (Supabase Auth when connected, demo auth otherwise). */
  user: AuthUser | null
  authLoading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (data: SignUpData) => Promise<AuthResult>
  signOut: () => Promise<void>
  refreshAuth: () => Promise<void>
  updateProfileData: (data: { name: string; phone: string }) => Promise<AuthResult>
}

const StoreContext = createContext<StoreValue | null>(null)

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>(() => read<CartItem[]>('abg-cart', []))
  const [wishlist, setWishlist] = useState<string[]>(() => read<string[]>('abg-wishlist', []))
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [settings, setSettings] = useState<SiteSettings>(() => getSettings())

  useEffect(() => {
    const handler = () => setSettings(getSettings())
    window.addEventListener('abg-settings-change', handler)
    return () => window.removeEventListener('abg-settings-change', handler)
  }, [])

  // Load the real catalogue + settings from Supabase when connected.
  // Until then the shop uses the local sample catalogue (demo mode).
  useEffect(() => {
    void loadRemoteCatalog()
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchStoreSettings()
      if (remote) setSettings(saveSettings(remote))
    })()
  }, [])

  useEffect(() => {
    let cancelled = false
    getSessionUser()
      .then((u) => { if (!cancelled) setUser(u) })
      .finally(() => { if (!cancelled) setAuthLoading(false) })
    const unsubscribe = onAuthChange((u) => { if (!cancelled) setUser(u) })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('abg-cart', JSON.stringify(cart))
    } catch {
      /* storage unavailable — cart still works for this visit */
    }
  }, [cart])
  // Wishlist sync: when a signed-in customer uses Supabase, the
  // wishlist lives in the `wishlists` table (one row per user+product).
  // Local items are merged up on sign-in; toggling writes to both.
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    let cancelled = false
    void (async () => {
      if (!(await isRemoteReady())) return
      const remoteIds = await fetchWishlistIds(user.id)
      if (cancelled || remoteIds === null) return
      setWishlist((prev) => {
        const merged = [...new Set([...prev, ...remoteIds])]
        const missingOnServer = prev.filter((id) => !remoteIds.includes(id))
        for (const id of missingOnServer) {
          void addWishlistRow(user.id, id).catch(() => undefined)
        }
        return merged
      })
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])
  useEffect(() => {
    try {
      localStorage.setItem('abg-wishlist', JSON.stringify(wishlist))
    } catch {
      /* ignore */
    }
  }, [wishlist])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const showToast = (message: string) => setToast(message)

  const refreshAuth = async () => {
    setUser(await getSessionUser())
  }

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const result = await authSignIn(email, password)
    if (result.user) {
      setUser(result.user)
      showToast(`Welcome back, ${result.user.name}`)
    }
    return result
  }

  const signUp = async (data: SignUpData): Promise<AuthResult> => {
    const result = await authSignUp(data)
    if (result.user) {
      setUser(result.user)
      showToast(`Welcome to Al-Barakah Gadgets, ${result.user.name}`)
    }
    return result
  }

  const signOut = async () => {
    await authSignOut()
    setUser(null)
    showToast('Signed out')
  }

  const updateProfileData = async (data: { name: string; phone: string }): Promise<AuthResult> => {
    const result = await authUpdateProfile(data)
    if (result.user) setUser(result.user)
    return result
  }

  const addToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const found = prev.find((i) => i.productId === product.id)
      if (found) {
        return prev.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + qty } : i))
      }
      return [...prev, { productId: product.id, qty }]
    })
    showToast(`${product.name} added to cart`)
  }
  const removeFromCart = (productId: string) =>
    setCart((prev) => prev.filter((i) => i.productId !== productId))
  const setQty = (productId: string, qty: number) =>
    setCart((prev) =>
      qty <= 0
        ? prev.filter((i) => i.productId !== productId)
        : prev.map((i) => (i.productId === productId ? { ...i, qty } : i)),
    )
  const clearCart = () => setCart([])

  const toggleWishlist = (product: Product) => {
    setWishlist((prev) => {
      if (prev.includes(product.id)) {
        showToast(`${product.name} removed from wishlist`)
        if (user && isSupabaseConfigured) {
          void (async () => {
            if (await isRemoteReady()) await removeWishlistRow(user.id, product.id).catch(() => undefined)
          })()
        }
        return prev.filter((id) => id !== product.id)
      }
      showToast(`${product.name} saved to wishlist`)
      if (user && isSupabaseConfigured) {
        void (async () => {
          if (await isRemoteReady()) await addWishlistRow(user.id, product.id).catch(() => undefined)
        })()
      }
      return [...prev, product.id]
    })
  }

  const updateSettings = async (patch: Partial<SiteSettings>) => {
    const merged = { ...settings, ...patch }
    if (await isRemoteReady()) {
      // Throws on failure — the admin page shows the error.
      await upsertSettingsRow(merged)
    }
    setSettings(saveSettings(merged))
  }

  const value = useMemo<StoreValue>(() => {
    const cartCount = cart.reduce((s, i) => s + i.qty, 0)
    const catalog = getCatalogProducts()
    const cartSubtotal = cart.reduce((s, i) => {
      const p = catalog.find((x) => x.id === i.productId)
      return s + (p ? p.price * i.qty : 0)
    }, 0)
    return {
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      removeFromCart,
      setQty,
      clearCart,
      isInCart: (id) => cart.some((i) => i.productId === id),
      qtyInCart: (id) => cart.find((i) => i.productId === id)?.qty ?? 0,
      wishlist,
      toggleWishlist,
      isWishlisted: (id) => wishlist.includes(id),
      wishlistCount: wishlist.length,
      isCartOpen,
      openCart: () => setIsCartOpen(true),
      closeCart: () => setIsCartOpen(false),
      toast,
      showToast,
      settings,
      updateSettings,
      user,
      authLoading,
      signIn,
      signUp,
      signOut,
      refreshAuth,
      updateProfileData,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, wishlist, isCartOpen, toast, user, authLoading, settings])

  return (
    <StoreContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="animate-fade fixed bottom-5 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-emerald-deep px-5 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-gold/50" role="status">
          <span className="mr-2 text-gold-light">✦</span>
          {toast}
        </div>
      ) : null}
    </StoreContext.Provider>
  )
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
