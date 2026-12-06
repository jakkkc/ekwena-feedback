'use client'

import { useCallback, useEffect, useState } from 'react'
import { DASHBOARD_REFRESH_EVENT } from './DashboardNav'
import { fmtDateTime } from '@/lib/time'

type Entry = {
  id: string | number
  created_at: string
  actor_name: string | null
  action: string
  target: string | null
  details: Record<string, unknown> | null
}

const CATEGORIES = [
  { value: '', label: 'Everything' },
  { value: 'staff', label: 'Logins' },
  { value: 'feedback', label: 'Feedback' },
  { value: 'settings', label: 'Rules' },
  { value: 'roster', label: 'Team' },
  { value: 'group', label: 'Event groups' },
]

function describe(e: Entry) {
  const t = e.target || 'someone'
  switch (e.action) {
    case 'staff.add': return `Added a login for ${t}`
    case 'staff.disable': return `Disabled the login for ${t}`
    case 'staff.enable': return `Enabled the login for ${t}`
    case 'staff.pin_change': return `Changed the PIN for ${t}`
    case 'settings.update': return 'Changed the rules'
    case 'feedback.resolve': return `Resolved feedback: ${t}`
    case 'feedback.reopen': return `Reopened feedback: ${t}`
    case 'roster.add': return `Added ${t} to the team`
    case 'roster.remove': return `Removed ${t} from the team`
    case 'roster.rename': return `Renamed team member: ${t}`
    case 'roster.move': return `Moved team member: ${t}`
    case 'group.add': return `Created event group ${t}`
    case 'group.archive': return `Archived event group ${t}`
    case 'group.restore': return `Restored event group ${t}`
    case 'group.delete': return `Deleted event group ${t}`
    default: return e.action.replace(/[._]/g, ' ') + (e.target ? `: ${e.target}` : '')
  }
}

function when(iso: string) {
  return fmtDateTime(iso, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const selectCls = 'bg-beige-light border border-beige rounded-full px-3 py-1.5 text-sm font-body text-brown'

export function ActivityLog() {
  const [rows, setRows] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(100)

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams({ limit: String(limit) })
      if (category) p.set('category', category)
      if (from) p.set('from', from)
      if (to) p.set('to', to)
      const res = await fetch(`/api/activity?${p.toString()}`)
      if (!res.ok) {
        setError('Could not load the activity log.')
        setLoading(false)
        return
      }
      const data = await res.json()
      setRows(data.rows || [])
      setError('')
    } catch {
      setError('Could not load the activity log. Check your connection.')
    }
    setLoading(false)
  }, [category, from, to, limit])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    window.addEventListener(DASHBOARD_REFRESH_EVENT, load)
    return () => window.removeEventListener(DASHBOARD_REFRESH_EVENT, load)
  }, [load])

  const q = search.trim().toLowerCase()
  const shown = q
    ? rows.filter((e) => `${describe(e)} ${e.actor_name || ''}`.toLowerCase().includes(q))
    : rows

  return (
    <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm flex flex-col gap-4">
      <div>
        <h2 className="font-heading text-lg text-brown">Activity</h2>
        <p className="text-xs text-brown-light font-body">What managers have changed, newest first.</p>
      </div>

      <div className="flex gap-2 flex-wrap items-center">
        <select value={category} onChange={(e) => { setCategory(e.target.value); setLimit(100) }} className={selectCls} aria-label="Type">
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={selectCls} aria-label="From date" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={selectCls} aria-label="To date" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or action"
          className={selectCls + ' flex-1 min-w-[10rem]'}
        />
      </div>

      {loading ? (
        <p className="text-brown-light font-body text-sm">Loading...</p>
      ) : error ? (
        <p className="text-red-700 font-body text-sm">{error}</p>
      ) : shown.length === 0 ? (
        <p className="text-brown-light font-body text-sm">Nothing recorded for these filters yet.</p>
      ) : (
        <ul className="flex flex-col">
          {shown.map((e) => (
            <li key={e.id} className="border-t border-beige py-3 first:border-t-0">
              <p className="font-body text-sm text-brown font-semibold">{describe(e)}</p>
              <p className="font-body text-xs text-brown-light">
                {e.actor_name || 'Unknown'} · {when(e.created_at)}
              </p>
              {e.details && Object.keys(e.details).length > 0 && (
                <details className="mt-1">
                  <summary className="text-xs text-brown-light font-body cursor-pointer">Details</summary>
                  <pre className="text-xs font-body text-brown bg-beige-light rounded-lg p-2 mt-1 whitespace-pre-wrap break-words">
                    {JSON.stringify(e.details, null, 2)}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}

      {!loading && !error && rows.length >= limit && limit < 500 && (
        <button
          onClick={() => setLimit(limit + 100)}
          className="self-center text-sm underline text-brown-light font-body"
        >
          Show older
        </button>
      )}
    </div>
  )
}
