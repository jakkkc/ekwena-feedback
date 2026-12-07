'use client'

import { useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BRANCH_LABELS, OUTLET_LABELS } from '@/lib/venues'
import { DASHBOARD_REFRESH_EVENT } from './DashboardNav'
import { QuickDates } from './QuickDates'
import { staffOf, staffKey } from '@/lib/staffNames'
import { isFlagged, type AttentionRules } from '@/lib/attention'
import { useAttentionRules } from './useAttentionRules'
import { SectionTitle } from './SectionTitle'
import { chartTip, Hint } from './Tip'
import { compareTip } from '@/lib/tips'
import { LOW_SAMPLE } from '@/lib/areaStats'
import { pdfSafe } from '@/lib/pdfText'
import { addDays, endOfDay, firstOfMonth, fmtDateTime, hourOf, lastOfPreviousMonth, startOfDay, todayNairobi, weekdayOf } from '@/lib/time'

type Row = {
  id: string
  branch: string
  outlet: string | null
  group_name: string | null
  served_by: string | null
  served_by_list?: string[] | null
  how_heard?: string | null
  source?: string | null
  food_rating: number
  service_rating: number
  ambiance_rating: number
  hostess_rating: number | null
  cleanliness_rating: number | null
  value_rating: number | null
  wait_time_rating: number | null
  wifi_rating: number | null
  nps_score: number | null
  created_at: string
  resolved_at: string | null
}

type Mode = 'period' | 'branch' | 'outlet' | 'group' | 'daypart' | 'daytype' | 'guest' | 'source' | 'staff'
type Side = { value: string; from: string; to: string }
type Shared = { branch: string; outlet: string; from: string; to: string }
type Opt = { value: string; label: string }

const MODES: { key: Mode; label: string }[] = [
  { key: 'period', label: 'Period vs period' },
  { key: 'branch', label: 'Branch vs branch' },
  { key: 'outlet', label: 'Outlet vs outlet' },
  { key: 'group', label: 'Group vs group' },
  { key: 'daypart', label: 'Time of day' },
  { key: 'daytype', label: 'Weekday vs weekend' },
  { key: 'guest', label: 'New vs repeat guests' },
  { key: 'source', label: 'Tablet vs Guest QR' },
  { key: 'staff', label: 'Staff vs staff' },
]

const CATS: { key: string; label: string; get: (r: Row) => number | null }[] = [
  { key: 'food', label: 'Food', get: (r) => r.food_rating },
  { key: 'service', label: 'Service', get: (r) => r.service_rating },
  { key: 'ambiance', label: 'Ambiance', get: (r) => r.ambiance_rating },
  { key: 'hostess', label: 'Hostess', get: (r) => r.hostess_rating },
  { key: 'cleanliness', label: 'Cleanliness', get: (r) => r.cleanliness_rating },
  { key: 'value', label: 'Menu Variety', get: (r) => r.value_rating },
  { key: 'wait', label: 'Beverage', get: (r) => r.wait_time_rating },
  { key: 'wifi', label: 'Wifi', get: (r) => r.wifi_rating },
]

const DAYPARTS: Opt[] = [
  { value: 'breakfast', label: 'Breakfast (5am-11am)' },
  { value: 'lunch', label: 'Lunch (11am-4pm)' },
  { value: 'evening', label: 'Evening (4pm-10pm)' },
  { value: 'night', label: 'Night (10pm-5am)' },
]
const GUESTTYPES: Opt[] = [
  { value: 'repeat', label: 'Repeat guests' },
  { value: 'new', label: 'New guests' },
]
const SOURCES: Opt[] = [
  { value: 'tablet', label: 'Tablet (staff-collected)' },
  { value: 'qr', label: 'Guest QR' },
]
const DAYTYPES: Opt[] = [
  { value: 'weekday', label: 'Weekdays (Mon-Fri)' },
  { value: 'weekend', label: 'Weekend (Sat-Sun)' },
]

const BL = BRANCH_LABELS as unknown as Record<string, string>
const OL = OUTLET_LABELS as unknown as Record<string, string>

// All dates are Nairobi calendar days.
function daypartOf(d: Date) {
  const h = hourOf(d)
  if (h >= 5 && h < 11) return 'breakfast'
  if (h >= 11 && h < 16) return 'lunch'
  if (h >= 16 && h < 22) return 'evening'
  return 'night'
}
function daytypeOf(d: Date) {
  const w = weekdayOf(d)
  return w === 0 || w === 6 ? 'weekend' : 'weekday'
}
function thisVsLastMonth(): [Side, Side] {
  const today = todayNairobi()
  const a = { value: '', from: firstOfMonth(today), to: today }
  const lastEnd = lastOfPreviousMonth(today)
  const b = { value: '', from: firstOfMonth(lastEnd), to: lastEnd }
  return [a, b]
}
function last7VsPrev7(): [Side, Side] {
  const day = (back: number) => addDays(todayNairobi(), -back)
  return [
    { value: '', from: day(6), to: day(0) },
    { value: '', from: day(13), to: day(7) },
  ]
}
function uniq(values: (string | null)[]) {
  return Array.from(new Set(values.filter((v): v is string => !!v))).sort()
}
function optionsFor(mode: Mode, rows: Row[]): Opt[] {
  if (mode === 'branch') return Object.keys(BL).map((k) => ({ value: k, label: BL[k] || k }))
  if (mode === 'outlet') return Object.keys(OL).map((k) => ({ value: k, label: OL[k] || k }))
  if (mode === 'group') return uniq(rows.map((r) => r.group_name)).map((v) => ({ value: v, label: v }))
  if (mode === 'staff') return uniq(rows.flatMap((r) => staffOf(r))).map((v) => ({ value: v, label: v }))
  if (mode === 'daypart') return DAYPARTS
  if (mode === 'daytype') return DAYTYPES
  if (mode === 'guest') return GUESTTYPES
  if (mode === 'source') return SOURCES
  return []
}

function sideRows(rows: Row[], mode: Mode, sh: Shared, side: Side) {
  const from = mode === 'period' ? side.from : sh.from
  const to = mode === 'period' ? side.to : sh.to
  const f = from ? startOfDay(from) : null
  const t = to ? endOfDay(to) : null
  return rows.filter((r) => {
    const d = new Date(r.created_at)
    if (f && d < f) return false
    if (t && d > t) return false
    if (mode === 'branch') {
      if (r.branch !== side.value) return false
    } else if (sh.branch !== 'all' && r.branch !== sh.branch) return false
    if (mode === 'outlet') {
      if (r.outlet !== side.value) return false
    } else if (sh.outlet !== 'all' && r.outlet !== sh.outlet) return false
    if (mode === 'group' && r.group_name !== side.value) return false
    if (mode === 'staff' && !staffOf(r).some((n) => staffKey(n) === staffKey(side.value))) return false
    if (mode === 'daypart' && daypartOf(d) !== side.value) return false
    if (mode === 'daytype' && daytypeOf(d) !== side.value) return false
    if (mode === 'source' && (r.source === 'qr' ? 'qr' : 'tablet') !== side.value) return false
    if (mode === 'guest' && (r.how_heard === 'repeat_guest' ? 'repeat' : 'new') !== side.value) return false
    return true
  })
}

type Metrics = {
  n: number
  overall: number | null
  nps: number | null
  csat: number | null
  attention: number
  cats: Record<string, number | null>
}

function avg(v: number[]) {
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null
}

function metricsOf(rows: Row[], rules: AttentionRules): Metrics {
  const all: number[] = []
  const cats: Record<string, number | null> = {}
  CATS.forEach((c) => {
    const v = rows.map(c.get).filter((x): x is number => x != null)
    cats[c.key] = avg(v)
    if (c.key !== 'wifi') all.push(...v)
  })
  const scores = rows.map((r) => r.nps_score).filter((x): x is number => x != null)
  const prom = scores.filter((s) => s >= 9).length
  const det = scores.filter((s) => s <= 6).length
  const attention = rows.filter((r) => !r.resolved_at && isFlagged(r, rules)).length
  return {
    n: rows.length,
    overall: avg(all),
    nps: scores.length ? Math.round(((prom - det) / scores.length) * 100) : null,
    csat: all.length ? Math.round((all.filter((v) => v >= 4).length / all.length) * 100) : null,
    attention,
    cats,
  }
}

type Line = { label: string; a: number | null; b: number | null; better: 'high' | 'low' | 'none'; suffix?: string }

function winner(l: Line): 'a' | 'b' | null {
  if (l.better === 'none' || l.a == null || l.b == null || l.a === l.b) return null
  const aWins = l.better === 'high' ? l.a > l.b : l.a < l.b
  return aWins ? 'a' : 'b'
}
function fmt(v: number | null, suffix = '') {
  return v == null ? '-' : `${v}${suffix}`
}
function diffOf(l: Line) {
  if (l.a == null || l.b == null) return '-'
  const d = Math.round((l.a - l.b) * 100) / 100
  return `${d > 0 ? '+' : ''}${d}${l.suffix || ''}`
}

const selectCls =
  'bg-beige-light border border-beige rounded-full px-3 py-1.5 text-sm font-body text-brown max-w-full'
const A_COLOR = '#BF6B34'
const B_COLOR = '#5D4037'

export function CompareTab() {
  const rules = useAttentionRules()
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<Mode>('period')
  const [sides, setSides] = useState<[Side, Side]>(thisVsLastMonth)
  const [sh, setSh] = useState<Shared>({ branch: 'all', outlet: 'all', from: '', to: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard/feedback')
      if (!res.ok) {
        setError('Could not load feedback.')
        setLoading(false)
        return
      }
      const data = await res.json()
      setRows(data.rows || [])
      setError('')
    } catch {
      setError('Could not load feedback. Check your connection.')
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    window.addEventListener(DASHBOARD_REFRESH_EVENT, load)
    return () => window.removeEventListener(DASHBOARD_REFRESH_EVENT, load)
  }, [load])

  function changeMode(m: Mode) {
    setMode(m)
    if (m === 'period') {
      setSides(thisVsLastMonth())
      return
    }
    const o = optionsFor(m, rows)
    const first = o[0]?.value ?? ''
    setSides([
      { value: first, from: '', to: '' },
      { value: o[1]?.value ?? first, from: '', to: '' },
    ])
  }
  function setSide(i: 0 | 1, patch: Partial<Side>) {
    setSides((prev) => {
      const next: [Side, Side] = [prev[0], prev[1]]
      next[i] = { ...prev[i], ...patch }
      return next
    })
  }

  const options = optionsFor(mode, rows)
  const ma = metricsOf(sideRows(rows, mode, sh, sides[0]), rules)
  const mb = metricsOf(sideRows(rows, mode, sh, sides[1]), rules)
  const labelOf = (s: Side) =>
    mode === 'period'
      ? `${s.from || 'start'} to ${s.to || 'today'}`
      : options.find((o) => o.value === s.value)?.label || s.value || '-'
  const labelA = labelOf(sides[0])
  const labelB = labelOf(sides[1])
  const modeLabel = MODES.find((m) => m.key === mode)?.label || ''

  const lines: Line[] = [
    { label: 'Responses', a: ma.n, b: mb.n, better: 'none' },
    { label: 'Overall average', a: ma.overall, b: mb.overall, better: 'high' },
    { label: 'NPS', a: ma.nps, b: mb.nps, better: 'high' },
    { label: 'CSAT (share of 4-5 star ratings)', a: ma.csat, b: mb.csat, better: 'high', suffix: '%' },
    { label: 'Needs attention (open)', a: ma.attention, b: mb.attention, better: 'low' },
    ...CATS.map((c) => ({ label: c.label, a: ma.cats[c.key], b: mb.cats[c.key], better: 'high' as const })),
  ]
  const chartData = CATS.map((c) => ({ name: c.label, A: ma.cats[c.key] ?? 0, B: mb.cats[c.key] ?? 0 }))

  const sharedParts: string[] = []
  if (mode !== 'branch' && sh.branch !== 'all') sharedParts.push(BL[sh.branch] || sh.branch)
  if (mode !== 'outlet' && sh.outlet !== 'all') sharedParts.push(OL[sh.outlet] || sh.outlet)
  if (mode !== 'period' && (sh.from || sh.to)) sharedParts.push(`${sh.from || 'start'} to ${sh.to || 'today'}`)
  const sharedText = sharedParts.join(', ')
  const lowSide = [ma.n < LOW_SAMPLE ? `A (${ma.n})` : '', mb.n < LOW_SAMPLE ? `B (${mb.n})` : ''].filter(Boolean)

  async function downloadPdf() {
    setBusy(true)
    try {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ unit: 'mm', format: 'a4' })
      let y = 18
      const grey = [93, 64, 55]
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(18)
      doc.setTextColor(grey[0], grey[1], grey[2])
      doc.text('Comparison Report', 14, y)
      y += 7
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.text(`Comparing: ${modeLabel}`, 14, y)
      y += 5
      doc.setTextColor(191, 107, 52)
      doc.text(`A: ${pdfSafe(labelA)}  (${ma.n} responses)`, 14, y)
      y += 5
      doc.setTextColor(grey[0], grey[1], grey[2])
      doc.text(`B: ${pdfSafe(labelB)}  (${mb.n} responses)`, 14, y)
      y += 5
      if (sharedText) {
        doc.text(`Filters: ${pdfSafe(sharedText)}`, 14, y)
        y += 5
      }
      doc.setFontSize(8)
      doc.text(`Generated ${fmtDateTime(new Date())}`, 14, y)
      y += 8
      doc.setFontSize(10)
      doc.setFont('helvetica', 'bold')
      doc.text('Metric', 14, y)
      doc.text('A', 112, y, { align: 'right' })
      doc.text('B', 142, y, { align: 'right' })
      doc.text('Difference (A - B)', 196, y, { align: 'right' })
      y += 2
      doc.setDrawColor(200, 190, 180)
      doc.line(14, y, 196, y)
      y += 5
      doc.setFont('helvetica', 'normal')
      lines.forEach((l) => {
        const w = winner(l)
        doc.setTextColor(grey[0], grey[1], grey[2])
        doc.text(l.label, 14, y)
        doc.setTextColor(w === 'a' ? 22 : grey[0], w === 'a' ? 101 : grey[1], w === 'a' ? 52 : grey[2])
        doc.text(fmt(l.a, l.suffix), 112, y, { align: 'right' })
        doc.setTextColor(w === 'b' ? 22 : grey[0], w === 'b' ? 101 : grey[1], w === 'b' ? 52 : grey[2])
        doc.text(fmt(l.b, l.suffix), 142, y, { align: 'right' })
        doc.setTextColor(grey[0], grey[1], grey[2])
        doc.text(diffOf(l), 196, y, { align: 'right' })
        y += 6.5
      })
      y += 4
      doc.setTextColor(grey[0], grey[1], grey[2])
      doc.setFont('helvetica', 'bold')
      doc.text('Category ratings (out of 5)', 14, y)
      y += 6
      doc.setFont('helvetica', 'normal')
      CATS.forEach((c) => {
        if (y > 270) {
          doc.addPage()
          y = 18
        }
        const va = ma.cats[c.key]
        const vb = mb.cats[c.key]
        doc.setTextColor(grey[0], grey[1], grey[2])
        doc.text(c.label, 14, y + 3)
        doc.setFillColor(191, 107, 52)
        if (va) doc.rect(46, y, (va / 5) * 120, 3, 'F')
        doc.setFillColor(93, 64, 55)
        if (vb) doc.rect(46, y + 4, (vb / 5) * 120, 3, 'F')
        doc.setFontSize(8)
        doc.text(fmt(va), 170, y + 2.5)
        doc.text(fmt(vb), 170, y + 6.5)
        doc.setFontSize(10)
        y += 11
      })
      y += 2
      doc.setFontSize(8)
      doc.setTextColor(191, 107, 52)
      doc.text('Orange bar = A', 14, y)
      doc.setTextColor(93, 64, 55)
      doc.text('Brown bar = B', 50, y)
      if (lowSide.length > 0) {
        y += 5
        doc.setTextColor(grey[0], grey[1], grey[2])
        doc.text(`Note: small sample (under ${LOW_SAMPLE} responses) for ${lowSide.join(' and ')}. Treat with care.`, 14, y)
      }
      doc.save(`comparison-${todayNairobi()}.pdf`)
    } finally {
      setBusy(false)
    }
  }

  const pickerFor = (i: 0 | 1) =>
    mode === 'period' ? (
      <div className="flex gap-2 items-center flex-wrap">
        <input type="date" value={sides[i].from} onChange={(e) => setSide(i, { from: e.target.value })} className={selectCls} aria-label="From date" />
        <span className="text-xs text-brown-light font-body">to</span>
        <input type="date" value={sides[i].to} onChange={(e) => setSide(i, { to: e.target.value })} className={selectCls} aria-label="To date" />
      </div>
    ) : (
      <select value={sides[i].value} onChange={(e) => setSide(i, { value: e.target.value })} className={selectCls}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    )

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <SectionTitle help="compare">Compare</SectionTitle>
            <p className="text-xs text-brown-light font-body">Pick what to compare, then choose the two sides.</p>
          </div>
          <button
            onClick={downloadPdf}
            disabled={busy || loading || options.length === 0 && mode !== 'period'}
            className="flex items-center gap-1.5 bg-brown text-cream px-4 py-2 rounded-full font-body text-sm font-semibold hover:bg-brown-light transition disabled:opacity-50"
          >
            <Download size={16} /> {busy ? 'Preparing...' : 'Download PDF'}
          </button>
        </div>

        <div className="flex gap-2 flex-wrap">
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => changeMode(m.key)}
              className={`px-3 py-1.5 rounded-full text-sm font-body border transition ${
                mode === m.key ? 'bg-orange text-cream border-orange' : 'bg-beige-light text-brown border-beige hover:border-orange'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === 'guest' && (
          <p className="text-xs text-brown-light font-body">
            Repeat guests are responses where the guest chose &quot;Repeat Guest&quot; for how they heard about us. Everyone else counts as new.
          </p>
        )}
        {mode === 'source' && (
          <p className="text-xs text-brown-light font-body">
            Guest QR is the QR form. Tablet is every response collected by staff.
          </p>
        )}
        {mode === 'staff' && (
          <p className="text-xs text-brown-light font-body">
            A response that names several staff counts in full for each of them.
          </p>
        )}

        {mode === 'period' && (
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setSides(thisVsLastMonth())} className="text-xs underline text-brown-light font-body">This month vs last month</button>
            <button onClick={() => setSides(last7VsPrev7())} className="text-xs underline text-brown-light font-body">Last 7 days vs previous 7</button>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-3">
          <div className="rounded-xl border-2 p-3 flex flex-col gap-2" style={{ borderColor: A_COLOR }}>
            <p className="text-xs font-semibold font-body" style={{ color: A_COLOR }}>Side A</p>
            {pickerFor(0)}
          </div>
          <div className="rounded-xl border-2 p-3 flex flex-col gap-2" style={{ borderColor: B_COLOR }}>
            <p className="text-xs font-semibold font-body" style={{ color: B_COLOR }}>Side B</p>
            {pickerFor(1)}
          </div>
        </div>

        <div className="flex gap-2 items-center flex-wrap">
          <span className="text-xs text-brown-light font-body">Apply to both sides:</span>
          {mode !== 'branch' && (
            <select value={sh.branch} onChange={(e) => setSh({ ...sh, branch: e.target.value })} className={selectCls} aria-label="Branch">
              <option value="all">All branches</option>
              {Object.keys(BL).map((k) => (
                <option key={k} value={k}>{BL[k] || k}</option>
              ))}
            </select>
          )}
          {mode !== 'outlet' && (
            <select value={sh.outlet} onChange={(e) => setSh({ ...sh, outlet: e.target.value })} className={selectCls} aria-label="Outlet">
              <option value="all">All outlets</option>
              {Object.keys(OL).map((k) => (
                <option key={k} value={k}>{OL[k] || k}</option>
              ))}
            </select>
          )}
          {mode !== 'period' && (
            <>
              <QuickDates from={sh.from} to={sh.to} onChange={(f, t) => setSh({ ...sh, from: f, to: t })} />
              <input type="date" value={sh.from} onChange={(e) => setSh({ ...sh, from: e.target.value })} className={selectCls} aria-label="From date" />
              <input type="date" value={sh.to} onChange={(e) => setSh({ ...sh, to: e.target.value })} className={selectCls} aria-label="To date" />
            </>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-brown-light font-body">Loading...</p>
      ) : error ? (
        <p className="text-red-700 font-body text-sm">{error}</p>
      ) : mode !== 'period' && options.length === 0 ? (
        <p className="text-brown-light font-body text-sm">No data for this comparison yet.</p>
      ) : (
        <>
          {lowSide.length > 0 && (
            <div className="bg-orange/10 border border-orange rounded-2xl p-3 text-sm font-body text-brown">
              Small sample: {lowSide.join(' and ')} {lowSide.length > 1 ? 'have' : 'has'} fewer than {LOW_SAMPLE} responses, so differences may be down to chance.
            </div>
          )}

          <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm font-body text-brown">
                <thead>
                  <tr className="text-left text-xs text-brown-light align-bottom">
                    <th className="py-2 pr-3">Metric</th>
                    <th className="py-2 pr-3" style={{ color: A_COLOR }}>A<br /><span className="font-normal">{labelA}</span></th>
                    <th className="py-2 pr-3" style={{ color: B_COLOR }}>B<br /><span className="font-normal">{labelB}</span></th>
                    <th className="py-2">A - B</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const w = winner(l)
                    return (
                      <Hint as="tr" key={l.label} tip={compareTip(l, labelA, labelB)} className="border-t border-beige hover:bg-beige-light transition">
                        <td className="py-2 pr-3">{l.label}</td>
                        <td className={`py-2 pr-3 ${w === 'a' ? 'font-semibold text-green-700' : ''}`}>{fmt(l.a, l.suffix)}</td>
                        <td className={`py-2 pr-3 ${w === 'b' ? 'font-semibold text-green-700' : ''}`}>{fmt(l.b, l.suffix)}</td>
                        <td className="py-2 text-brown-light">{diffOf(l)}</td>
                      </Hint>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-brown-light font-body mt-3">Green marks the better side. Wifi is not part of the overall average.</p>
          </div>

          <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
            <h2 className="font-heading text-lg text-brown mb-4">Category ratings</h2>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                <XAxis dataKey="name" stroke="#5D4037" fontSize={11} interval={0} angle={-30} textAnchor="end" height={60} />
                <YAxis domain={[0, 5]} stroke="#5D4037" fontSize={12} />
                <Tooltip {...chartTip<{ name: string }>((p) => compareTip(lines.find((l) => l.label === p.name)!, labelA, labelB))} />
                <Legend />
                <Bar dataKey="A" name={`A: ${labelA}`} fill={A_COLOR} radius={[6, 6, 0, 0]} />
                <Bar dataKey="B" name={`B: ${labelB}`} fill={B_COLOR} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  )
}
