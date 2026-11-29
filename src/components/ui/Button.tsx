import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'gold' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  // Global rule 2: primary = emerald with gold accents
  primary:
    'bg-emerald-forest text-white hover:bg-emerald-deep shadow-sm hover:shadow-gold',
  // Global rule 3: secondary = gold outline
  secondary:
    'border-2 border-gold bg-transparent text-gold-dark hover:bg-gold hover:text-white',
  // Royal Gold with dark text (Buy Now) — dark text keeps gold readable
  gold: 'bg-gold text-emerald-deep hover:bg-gold-dark hover:text-white shadow-sm',
  ghost: 'bg-transparent text-emerald-deep hover:bg-ivory',
}

const sizes: Record<Size, string> = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-6 py-3 text-sm',
  lg: 'px-8 py-3.5 text-base',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
}

export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-wide transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
