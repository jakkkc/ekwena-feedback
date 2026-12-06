'use client'

import { useEffect, useState } from 'react'

type Preset = { key: string; label: string; from: string; to: string }

function iso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function add(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export function presetsFor(now: Date = new Date()): Preset[] {
  const y = now.getFullYear()
  const m = now.getMonth()
  const today = new Date(y, m, now.getDate())
  const weekStart = add(today, -((today.getDay() + 6) % 7)) // Monday
  return [
    { key: 'today', label: 'Today', from: iso(today), to: iso(today) },
    { key: 'yesterday', label: 'Yesterday', from: iso(add(today, -1)), to: iso(add(today, -1)) },
    { key: '7d', label: 'Last 7 days', from: iso(add(today, -6)), to: iso(today) },
    { key: '30d', label: 'Last 30 days', from: iso(add(today, -29)), to: iso(today) },
    { key: 'week', label: 'This week', from: iso(weekStart), to: iso(today) },
    { key: 'lastweek', label: 'Last week', from: iso(add(weekStart, -7)), to: iso(add(weekStart, -1)) },
    { key: 'month', label: 'This month', from: iso(new Date(y, m, 1)), to: iso(today) },
    { key: 'lastmonth', label: 'Last month', from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
    { key: 'all', label: 'All time', from: '', to: '' },
  ]
}

export function QuickDates({
  from,
  to,
  onChange,
}: {
  from: string
  to: string
  onChange: (from: string, to: string) => void
}) {
  const [list, setList] = useState<Preset[]>([])
  useEffect(() => {
    setList(presetsFor())
  }, [])

  return (
    <div className="w-full flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Quick date ranges">
      {list.map((p) => {
        const active = p.from === from && p.to === to
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(p.from, p.to)}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-body border transition ${
              active ? 'bg-orange text-cream border-orange' : 'bg-beige-light text-brown border-beige hover:border-orange'
            }`}
          >
            {p.label}
          </button>
        )
      })}
    </div>
  )
}
