import { Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatPrice } from '../../data/products'
import type { CartTotals } from '../../lib/cartTotals'

/** Shared order summary card — subtotal, discount, delivery, total (BDT). */
export default function OrderSummary({ totals, children }: { totals: CartTotals; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card">
      <h2 className="font-display text-xl text-emerald-deep">Order Summary</h2>

      {totals.toFreeDelivery > 0 ? (
        <div className="mt-4 rounded-2xl bg-ivory px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-ink/70">
            <Truck className="h-4 w-4 shrink-0 text-gold" />
            Add <strong className="text-emerald-deep">{formatPrice(totals.toFreeDelivery)}</strong> more for free delivery
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white ring-1 ring-gold/20">
            <div
              className="h-full rounded-full bg-gold transition-all"
              style={{ width: `${Math.min(100, (totals.itemsTotal / (totals.itemsTotal + totals.toFreeDelivery)) * 100)}%` }}
            />
          </div>
        </div>
      ) : (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-ivory px-4 py-3 text-sm font-semibold text-emerald-forest">
          <Truck className="h-4 w-4 text-gold" /> You have unlocked free delivery!
        </p>
      )}

      <dl className="mt-5 space-y-2.5 text-sm">
        <div className="flex justify-between text-ink/70">
          <dt>Subtotal ({totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'})</dt>
          <dd className="font-bold text-ink">{formatPrice(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between text-ink/70">
          <dt>Discount</dt>
          <dd className="font-bold text-emerald-forest">
            {totals.discount > 0 ? `− ${formatPrice(totals.discount)}` : formatPrice(0)}
          </dd>
        </div>
        <div className="flex justify-between text-ink/70">
          <dt>Delivery Charge</dt>
          <dd className="font-bold text-ink">{totals.delivery === 0 ? 'Free' : formatPrice(totals.delivery)}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-gold/25 pt-3 text-emerald-deep">
          <dt className="text-base font-extrabold">Total Amount</dt>
          <dd className="font-display text-2xl">{formatPrice(totals.total)}</dd>
        </div>
      </dl>

      {totals.discount > 0 ? (
        <p className="mt-3 rounded-full bg-gold/10 px-4 py-2 text-center text-xs font-bold text-gold-dark ring-1 ring-gold/30">
          You save {formatPrice(totals.discount)} on this order
        </p>
      ) : null}

      {children ? <div className="mt-5 space-y-2.5">{children}</div> : null}
    </div>
  )
}
