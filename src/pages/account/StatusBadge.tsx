import type { DisplayStatus } from '../../lib/orders'

const tones: Record<DisplayStatus, string> = {
  Pending: 'bg-gold/15 text-gold-dark ring-gold/40',
  Confirmed: 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25',
  Processing: 'bg-gold/15 text-gold-dark ring-gold/40',
  Shipped: 'bg-emerald-deep/10 text-emerald-deep ring-emerald-deep/25',
  Delivered: 'bg-emerald-forest text-white ring-emerald-forest',
  Cancelled: 'bg-red-50 text-red-600 ring-red-200',
}

/** Order status pill — Pending, Confirmed, Processing, Shipped, Delivered, Cancelled. */
export default function StatusBadge({ status }: { status: DisplayStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${tones[status]}`}>
      {status}
    </span>
  )
}
