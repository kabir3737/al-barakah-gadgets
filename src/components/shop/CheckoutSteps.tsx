import { Check } from 'lucide-react'

export type CheckoutStep = 'cart' | 'checkout' | 'confirmation'

const steps: Array<{ id: CheckoutStep; label: string }> = [
  { id: 'cart', label: 'Cart' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'confirmation', label: 'Confirmation' },
]

/** Three-step progress indicator for Cart → Checkout → Confirmation. */
export default function CheckoutSteps({ current }: { current: CheckoutStep }) {
  const currentIndex = steps.findIndex((s) => s.id === current)
  return (
    <ol className="mx-auto flex max-w-md items-center justify-center" aria-label="Checkout progress">
      {steps.map((step, i) => {
        const done = i < currentIndex
        const active = i === currentIndex
        return (
          <li key={step.id} className={`flex items-center ${i < steps.length - 1 ? 'flex-1' : ''}`}>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-extrabold ring-2 transition ${
                  done
                    ? 'bg-emerald-forest text-white ring-emerald-forest'
                    : active
                      ? 'bg-gold text-emerald-deep ring-gold'
                      : 'bg-white text-ink/40 ring-gold/25'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                {done ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className={`text-[11px] font-bold uppercase tracking-[0.14em] ${active ? 'text-emerald-deep' : done ? 'text-emerald-forest' : 'text-ink/45'}`}>
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 ? (
              <div className={`mx-2 mb-5 h-0.5 flex-1 rounded-full ${i < currentIndex ? 'bg-emerald-forest' : 'bg-gold/25'}`} />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
