interface SectionHeadingProps {
  eyebrow: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
}

/** Reusable section heading — gold eyebrow, display title, gold rule. */
export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
}: SectionHeadingProps) {
  const alignCls = align === 'center' ? 'text-center items-center' : 'text-left items-start'
  return (
    <div className={`flex flex-col gap-3 ${alignCls}`}>
      <span className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold-dark">
        {eyebrow}
      </span>
      <h2 className="balance font-display text-3xl text-emerald-deep sm:text-4xl">{title}</h2>
      <span className={`gold-rule ${align === 'left' ? 'mx-0' : ''}`} aria-hidden="true" />
      {subtitle ? (
        <p className="max-w-2xl text-base leading-relaxed text-ink/70">{subtitle}</p>
      ) : null}
    </div>
  )
}
