import { useEffect, useState } from 'react'

interface Parts {
  days: number
  hours: number
  minutes: number
  seconds: number
}

function diff(target: Date): Parts {
  const ms = Math.max(0, target.getTime() - Date.now())
  const totalSeconds = Math.floor(ms / 1000)
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  }
}

/** Live countdown to the sale end date. */
export default function CountdownTimer({ target }: { target: Date }) {
  const [parts, setParts] = useState<Parts>(() => diff(target))

  useEffect(() => {
    const t = setInterval(() => setParts(diff(target)), 1000)
    return () => clearInterval(t)
  }, [target])

  const cells: Array<[number, string]> = [
    [parts.days, 'Days'],
    [parts.hours, 'Hours'],
    [parts.minutes, 'Mins'],
    [parts.seconds, 'Secs'],
  ]

  return (
    <div className="flex gap-2.5" role="timer" aria-label="Sale ends in">
      {cells.map(([value, label]) => (
        <div
          key={label}
          className="flex min-w-[64px] flex-col items-center rounded-xl bg-white/10 px-3 py-2.5 ring-1 ring-gold/40 backdrop-blur"
        >
          <span className="font-display text-2xl leading-none text-gold-light">
            {String(value).padStart(2, '0')}
          </span>
          <span className="mt-1 text-[11px] font-bold uppercase tracking-wider text-white/70">
            {label}
          </span>
        </div>
      ))}
    </div>
  )
}
