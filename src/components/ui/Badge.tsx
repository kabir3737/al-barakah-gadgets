import type { ReactNode } from 'react'

const tones = {
  gold: 'bg-gold/10 text-gold-dark ring-gold/30',
  emerald: 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/20',
  dark: 'bg-emerald-deep text-white ring-emerald-deep',
} as const

export default function Badge({
  tone = 'gold',
  children,
}: {
  tone?: keyof typeof tones
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
