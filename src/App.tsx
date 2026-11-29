import { Suspense, lazy, useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import CartDrawer from './components/layout/CartDrawer'
import Footer from './components/layout/Footer'
import Header from './components/layout/Header'
import About from './pages/About'
import Contact from './pages/Contact'
import Home from './pages/Home'
import NotFound from './pages/NotFound'
import ProductDetail from './pages/ProductDetail'
import Shop, { type Collection } from './pages/Shop'
import Wishlist from './pages/Wishlist'
import { StoreProvider } from './store/StoreContext'
import RequireAuth from './components/auth/RequireAuth'
import RequireAdmin from './components/admin/RequireAdmin'

/**
 * Code splitting (Step 10, QA) — the admin dashboard, customer account,
 * auth and checkout flows load on demand instead of in the first bundle.
 * The shop itself (Home / Shop / ProductDetail) stays in the initial
 * bundle so browsing is instant. Each lazy route shows the branded
 * spinner while its chunk loads.
 */
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const OrderConfirmation = lazy(() => import('./pages/OrderConfirmation'))
const Login = lazy(() => import('./pages/auth/Login'))
const Register = lazy(() => import('./pages/auth/Register'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'))
const AdminSetup = lazy(() => import('./pages/admin/AdminSetup'))
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminProductForm = lazy(() => import('./pages/admin/AdminProductForm'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminOrderDetail = lazy(() => import('./pages/admin/AdminOrderDetail'))
const AdminCustomers = lazy(() => import('./pages/admin/AdminCustomers'))
const AdminCustomerDetail = lazy(() => import('./pages/admin/AdminCustomerDetail'))
const AdminCategories = lazy(() => import('./pages/admin/AdminCategories'))
const AdminCoupons = lazy(() => import('./pages/admin/AdminCoupons'))
const AdminBanners = lazy(() => import('./pages/admin/AdminBanners'))
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'))
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'))
const AccountLayout = lazy(() => import('./pages/account/AccountLayout'))
const AccountOverview = lazy(() => import('./pages/account/AccountOverview'))
const AccountProfile = lazy(() => import('./pages/account/AccountProfile'))
const AccountOrders = lazy(() => import('./pages/account/AccountOrders'))
const AccountOrderDetail = lazy(() => import('./pages/account/AccountOrderDetail'))
const AccountAddresses = lazy(() => import('./pages/account/AccountAddresses'))
const AccountWishlist = lazy(() => import('./pages/account/AccountWishlist'))
const ChangePassword = lazy(() => import('./pages/account/ChangePassword'))

function PageLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center bg-ivory" role="status" aria-label="Loading page">
      <Loader2 className="h-8 w-8 animate-spin text-emerald-forest" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/**
 * Routing (Step 2) — HashRouter on purpose.
 * GitHub Pages is a static host with no server rewrites, so
 * BrowserRouter would 404 on refresh / direct links. HashRouter
 * keeps every route working on Pages, e.g. /#/shop.
 * Routes: /  /shop  /shop/category/:categoryId  /product/:productId
 * /new-arrivals  /best-sellers  /offers  /wishlist  /cart  /checkout
 * /order/:orderId  /login  /register  /forgot-password  /reset-password
 * /account (guarded: overview, profile, orders, orders/:orderId,
 * addresses, wishlist, change-password)  /admin (admin-only: overview,
 * products, orders, customers, categories, coupons, banners, reviews,
 * settings)  /admin/setup (first-admin bootstrap)  /about  /contact
 * (+ 404). Supabase data tables arrive with the admin migration.
 */
function ScrollToTop() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname, search])
  return null
}

function CollectionPage({ collection }: { collection: Collection }) {
  return <Shop collection={collection} />
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <ScrollToTop />
        <div className="flex min-h-screen flex-col bg-white font-sans text-ink">
          <Header />
          <div className="flex-1">
            <Suspense fallback={<PageLoading />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/shop/category/:categoryId" element={<Shop />} />
                <Route path="/product/:productId" element={<ProductDetail />} />
                <Route path="/new-arrivals" element={<CollectionPage collection="new" />} />
                <Route path="/best-sellers" element={<CollectionPage collection="best" />} />
                <Route path="/offers" element={<CollectionPage collection="offers" />} />
                <Route path="/wishlist" element={<Wishlist />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order/:orderId" element={<OrderConfirmation />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/admin/setup" element={<AdminSetup />} />
                <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
                  <Route index element={<AdminOverview />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="products/new" element={<AdminProductForm />} />
                  <Route path="products/:id/edit" element={<AdminProductForm />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="orders/:orderId" element={<AdminOrderDetail />} />
                  <Route path="customers" element={<AdminCustomers />} />
                  <Route path="customers/:email" element={<AdminCustomerDetail />} />
                  <Route path="categories" element={<AdminCategories />} />
                  <Route path="coupons" element={<AdminCoupons />} />
                  <Route path="banners" element={<AdminBanners />} />
                  <Route path="reviews" element={<AdminReviews />} />
                  <Route path="settings" element={<AdminSettings />} />
                </Route>
                <Route path="/account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
                  <Route index element={<AccountOverview />} />
                  <Route path="profile" element={<AccountProfile />} />
                  <Route path="orders" element={<AccountOrders />} />
                  <Route path="orders/:orderId" element={<AccountOrderDetail />} />
                  <Route path="addresses" element={<AccountAddresses />} />
                  <Route path="wishlist" element={<AccountWishlist />} />
                  <Route path="change-password" element={<ChangePassword />} />
                </Route>
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </div>
          <Footer />
        </div>
        <CartDrawer />
      </HashRouter>
    </StoreProvider>
  )
}
