/**
 * Brand-coloured SVG charts (Step 7) — no chart library, full control
 * of the emerald / gold palette and a tiny bundle.
 */

interface Point {
  label: string
  value: number
}

function niceMax(value: number): number {
  if (value <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / pow) * pow
}

/** Vertical bars — daily / monthly sales. */
export function BarChart({ data, formatValue, height = 220 }: { data: Point[]; formatValue: (n: number) => string; height?: number }) {
  const max = niceMax(Math.max(...data.map((d) => d.value)))
  const w = 640
  const h = height
  const padB = 28
  const padT = 28
  const bw = (w / data.length) * 0.6
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Bar chart">
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = padT + (h - padB - padT) * (1 - f)
        return (
          <g key={f}>
            <line x1={0} x2={w} y1={y} y2={y} stroke="#C99A2E" strokeOpacity={0.15} />
            <text x={w - 2} y={y - 4} textAnchor="end" fontSize={10} fill="#252D27" fillOpacity={0.45}>
              {formatValue(max * f)}
            </text>
          </g>
        )
      })}
      {data.map((d, i) => {
        const x = (w / data.length) * i + (w / data.length - bw) / 2
        const barH = Math.max(0, ((h - padB - padT) * d.value) / max)
        const y = h - padB - barH
        return (
          <g key={d.label}>
            <rect x={x} y={y} width={bw} height={barH} rx={4} fill={i === data.length - 1 ? '#C99A2E' : '#075B3B'} />
            {d.value > 0 ? (
              <text x={x + bw / 2} y={Math.max(12, y - 6)} textAnchor="middle" fontSize={10} fontWeight={700} fill="#013024">
                {formatValue(d.value)}
              </text>
            ) : null}
            <text x={x + bw / 2} y={h - 8} textAnchor="middle" fontSize={10} fill="#252D27" fillOpacity={0.6}>
              {d.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/** Area / line chart — revenue trend. */
export function AreaChart({ data, formatValue, height = 220 }: { data: Point[]; formatValue: (n: number) => string; height?: number }) {
  const max = niceMax(Math.max(...data.map((d) => d.value)))
  const w = 640
  const h = height
  const padB = 28
  const padT = 24
  const padX = 8
  const xAt = (i: number) => padX + ((w - padX * 2) * i) / Math.max(1, data.length - 1)
  const yAt = (v: number) => padT + (h - padB - padT) * (1 - v / max)
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(d.value).toFixed(1)}`).join(' ')
  const area = `${line} L${xAt(data.length - 1).toFixed(1)},${h - padB} L${xAt(0).toFixed(1)},${h - padB} Z`
  const labelEvery = Math.ceil(data.length / 8)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Revenue trend chart">
      <defs>
        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C99A2E" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#C99A2E" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((f) => {
        const y = padT + (h - padB - padT) * (1 - f)
        return (
          <g key={f}>
            <line x1={padX} x2={w - padX} y1={y} y2={y} stroke="#C99A2E" strokeOpacity={0.15} />
            <text x={w - padX} y={y - 4} textAnchor="end" fontSize={10} fill="#252D27" fillOpacity={0.45}>
              {formatValue(max * f)}
            </text>
          </g>
        )
      })}
      <path d={area} fill="url(#revFill)" />
      <path d={line} fill="none" stroke="#075B3B" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <circle key={d.label} cx={xAt(i)} cy={yAt(d.value)} r={i === data.length - 1 ? 4.5 : 2.5} fill={i === data.length - 1 ? '#C99A2E' : '#075B3B'} />
      ))}
      {data.map((d, i) =>
        i % labelEvery === 0 || i === data.length - 1 ? (
          <text key={d.label} x={xAt(i)} y={h - 8} textAnchor="middle" fontSize={10} fill="#252D27" fillOpacity={0.6}>
            {d.label}
          </text>
        ) : null,
      )}
    </svg>
  )
}

/** Horizontal bars — best selling products. */
export function HorizontalBars({ data, formatValue }: { data: Array<{ label: string; value: number; sub?: string }>; formatValue: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="space-y-4">
      {data.map((d, i) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-bold text-emerald-deep">
              <span className="mr-2 text-gold-dark">#{i + 1}</span>
              {d.label}
            </span>
            <span className="shrink-0 font-extrabold text-emerald-deep">{formatValue(d.value)}</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ivory ring-1 ring-gold/20">
            <div
              className="h-full rounded-full bg-gold transition-all"
              style={{ width: `${Math.max(4, (d.value / max) * 100)}%` }}
            />
          </div>
          {d.sub ? <p className="mt-1 text-xs text-ink/55">{d.sub}</p> : null}
        </li>
      ))}
    </ul>
  )
}
