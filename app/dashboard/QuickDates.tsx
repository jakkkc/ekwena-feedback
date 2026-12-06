'use client'

import { useEffect, useState } from 'react'
import { addDays, dayOf, firstOfMonth, lastOfPreviousMonth, weekdayOfDay } from '@/lib/time'

type Preset = { key: string; label: string; from: string; to: string }

// "Today" and friends are Nairobi calendar days, whatever the device's own time zone is.
export function presetsFor(now: Date = new Date()): Preset[] {
  const today = dayOf(now)
  const weekStart = addDays(today, -((weekdayOfDay(today) + 6) % 7)) // Monday
  const lastMonthEnd = lastOfPreviousMonth(today)
  return [
    { key: 'today', label: 'Today', from: today, to: today },
    { key: 'yesterday', label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { key: '7d', label: 'Last 7 days', from: addDays(today, -6), to: today },
    { key: '30d', label: 'Last 30 days', from: addDays(today, -29), to: today },
    { key: 'week', label: 'This week', from: weekStart, to: today },
    { key: 'lastweek', label: 'Last week', from: addDays(weekStart, -7), to: addDays(weekStart, -1) },
    { key: 'month', label: 'This month', from: firstOfMonth(today), to: today },
    { key: 'lastmonth', label: 'Last month', from: firstOfMonth(lastMonthEnd), to: lastMonthEnd },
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
  onChange: (from: string, to: string, key?: string) => void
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
            onClick={() => {
              const fresh = presetsFor().find((x) => x.key === p.key) || p
              onChange(fresh.from, fresh.to, p.key)
            }}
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
