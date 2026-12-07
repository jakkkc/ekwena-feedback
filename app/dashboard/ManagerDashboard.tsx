'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, PieChart, Pie, Cell, ComposedChart,
} from 'recharts'
import {
  Star, MessageSquare, Users2, TrendingUp, ThumbsUp,
  Compass, Award, AlertTriangle, Download, Activity, Smile, FileDown, QrCode, List, Sparkles,
} from 'lucide-react'
import { ResolveButton, ResolvedList, type ResolvedItem } from './ResolveControls'
import { Tabs } from './Tabs'
import { CompareTab } from './CompareTab'
import { QuickDates, presetsFor } from './QuickDates'
import { AREAS, autoGranularity, npsPoints, previousCounts, previousNps, previousOverall, ratingPoints, type AreaKey, type Granularity, type NpsDay, type RatedArea, type TrendDay } from '@/lib/trend'
import { MIN_FOR_AVERAGE, MIN_RATINGS_TO_RANK, RATED_AREAS } from '@/lib/areaStats'
import { HELP, HELP_LINES, type HelpEntry } from '@/lib/help'
import { SectionTitle } from './SectionTitle'
import { chartTip, Hint } from './Tip'
import {
  areaTip, attentionTip, bestTip, busyTip, csatTip, driverTip, groupTip, npsGroupTip, npsTip, npsTrendTip, overallTip,
  placeTip, ratingTrendTip, repeatTip, shareTip, splitTip, staffTip, totalTip, visitsTip, volumeTip, type TipData,
} from '@/lib/tips'
import { StarSpread } from './StarSpread'
import { CommentThemes, type ThemeResult } from './CommentThemes'
import { themeReport } from '@/lib/themes'
import { pdfSafe } from '@/lib/pdfText'
import { GOOD, LOW, MID, MAX_AREAS, OFF, PREVIOUS, seriesColor, toggleArea } from '@/lib/palette'
import { DRIVER_MIN_PAIRS, driverSummary, type Drivers } from '@/lib/drivers'
import { addDays, daysBetween, fmtDate, fmtDateTime, todayNairobi } from '@/lib/time'

const BRANCH_NAMES: Record<string, string> = {
  cottages: 'Cottages',
  tuuti: 'Tuuti',
}

const OUTLET_NAMES: Record<string, string> = {
  ekwena_restaurant: 'Ekwena Restaurant',
  duma_bar: 'Duma Bar',
  eswara_conference_hall: 'Eswara Conference Hall',
  ekwena_gardens: 'Ekwena Gardens',
}

function npsLabel(score: number | null): string {
  if (score == null) return ''
  if (score >= 70) return 'Excellent'
  if (score >= 30) return 'Great'
  if (score >= 0) return 'Good'
  return 'Needs Improvement'
}

type Stats = {
  grandAverageOverall: { avg: number; count: number }
  grandAverageByBranch: ({ branch: string; avg: number; count: number } & Record<RatedArea, number | null>)[]
  grandAverageByOutlet: ({ outlet: string; avg: number; count: number } & Record<RatedArea, number | null>)[]
  totalCount: number
  avgOverall: number
  avgHostess: number
  avgBeverage: number
  avgWifi: number
  avgFoodQuality: number
  avgMenuVariety: number
  avgService: number
  avgGeneralAmbiance: number
  avgAmbianceCleanliness: number
  lowestCategory: { label: string; value: number } | null
  branchComparison: ({ branch: string; count: number } & Record<RatedArea, number | null>)[]
  outletComparison: ({ outlet: string; count: number } & Record<RatedArea, number | null>)[]
  starSpread: { key: RatedArea; label: string; stars: number[] }[]
  npsDrivers: Drivers
  trend: TrendDay[]
  byWeekday: { label: string; count: number; avgOverall: number | null }[]
  byHour: { hour: number; count: number; avgOverall: number | null }[]
  recentComments: {
    id: string; branch: string; outlet: string | null; guestName: string | null; comment: string
    foodRating: number; serviceRating: number; ambianceRating: number; servedBy: string | null; createdAt: string
  }[]
  csat: { percent: number | null; satisfiedCount: number; totalRatings: number }
  npsTrend: NpsDay[]
  nps: { score: number | null; promoters: number; passives: number; detractors: number; responses: number }
  howHeard: { label: string; count: number }[]
  comparisonLines: {
    key: string; aLabel: string; bLabel: string
    aAvg: number; bAvg: number; aCount: number; bCount: number
  }[]
  staffLeaderboard: {
    ranked: boolean
    name: string; avgOverall: number; count: number
    avgFood: number; avgService: number; avgAmbiance: number
    avgHostess: number; avgBeverage: number; avgMenu: number; avgCleanliness: number; avgNps: number
  }[]
  collectionVolume: { name: string; count: number }[]
  bestFeedback: {
    id: string; branch: string; outlet: string | null; foodRating: number; serviceRating: number
    ambianceRating: number; hostessRating: number | null; cleanlinessRating: number | null
    valueRating: number | null; waitTimeRating: number | null; npsScore: number | null
    wifiRating?: number | null
    comment: string | null; servedBy: string | null
    collectedBy: string | null; guestName: string | null; guestPhone: string | null; createdAt: string
    groupName?: string | null
  }[]
  needsAttention: {
    id: string; branch: string; outlet: string | null; foodRating: number; serviceRating: number
    ambianceRating: number; hostessRating: number | null; cleanlinessRating: number | null
    valueRating: number | null; waitTimeRating: number | null; npsScore: number | null
    wifiRating?: number | null
    comment: string | null; servedBy: string | null
    collectedBy: string | null; guestName: string | null; guestPhone: string | null; createdAt: string
    groupName?: string | null
    reasons: string[]
  }[]
  resolvedAttention: ResolvedItem[]
  guestList: { name: string | null; phone: string | null; branch: string; outlet: string | null; createdAt: string; isRepeat: boolean; visits: number }[]
  repeatGuestCount: number
  groupSummary: { name: string; responses: number; unhappy: number; avgOverall: number; nps: number | null }[]
  groupOptions: string[]
  needsAttentionCount: number
  bestFeedbackCount: number
  commentThemes: ThemeResult
}


function StatCard({
  icon, label, value, href, onClick, delta, tip,
}: {
  tip: TipData
  icon: React.ReactNode
  label: string
  value: string | number
  href?: string
  onClick?: () => void
  delta?: { text: string; good: boolean | null }
}) {
  const base = 'bg-cream rounded-2xl p-4 flex flex-col gap-2 shadow-sm text-left'
  const inner = (
    <>
      <div className="flex items-start justify-between">
        <div className="text-orange">{icon}</div>
        {(href || onClick) && (
          <span aria-hidden className="text-brown-light opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition duration-200 motion-reduce:transition-none">→</span>
        )}
      </div>
      <p className="text-2xl font-heading text-brown">{value}</p>
      <p className="text-xs text-brown-light font-body">{label}</p>
      {delta && (
        <p className={`text-xs font-semibold font-body ${delta.good === null ? 'text-brown-light' : delta.good ? 'text-green-700' : 'text-red-700'}`}>
          {delta.text} <span className="font-normal text-brown-light">vs previous</span>
        </p>
      )}
    </>
  )
  if (!href && !onClick) return <Hint tip={tip} className={base}>{inner}</Hint>
  const cls = base + ' group cursor-pointer transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100'
  return href ? (
    <Hint tip={tip} as="a" href={href} className={cls}>{inner}</Hint>
  ) : (
    <Hint tip={tip} as="button" onClick={onClick} className={cls}>{inner}</Hint>
  )
}

function downloadCSV(rows: Stats['guestList']) {
  const header = ['Name', 'Phone/Email', 'Branch', 'Outlet', 'Date', 'Repeat Guest']
  const csvRows = [header.join(',')]
  rows.forEach((r) => {
    const line = [
      r.name || '',
      r.phone || '',
      BRANCH_NAMES[r.branch] || r.branch,
      r.outlet ? OUTLET_NAMES[r.outlet] || r.outlet : '',
      fmtDate(r.createdAt, {}, 'en-GB'),
      r.isRepeat ? 'Yes' : 'No',
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(',')
    csvRows.push(line)
  })
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'fb-guest-feedback-contacts.csv'
  a.click()
  URL.revokeObjectURL(url)
}

// The Feedback page's filter for each area.
const AREA_FILTERS: Record<RatedArea, string> = {
  food: 'food', service: 'service', ambiance: 'general', hostess: 'hostess',
  beverage: 'beverage', menu: 'menu', wifi: 'wifi', cleanliness: 'ambiance',
}

const LOWEST_KEYS: Record<string, RatedArea> = {
  'Food Quality & Options': 'food', 'Quality of Service': 'service', 'General Ambiance': 'ambiance',
  'Hostess Reception': 'hostess', 'Beverage Quality': 'beverage', 'Menu Variety & Options': 'menu',
  'Ambiance & Cleanliness': 'cleanliness',
}

export function ManagerDashboard({ managerName }: { managerName: string }) {
  const [branchFilter, setBranchFilter] = useState<'all' | 'cottages' | 'tuuti'>('all')
  const [outletFilter, setOutletFilter] = useState('all')
  const [groupFilter, setGroupFilter] = useState('all')
  const [tabState, setTab] = useState('overview')
  const [customOpen, setCustomOpen] = useState(false)
  const [restored, setRestored] = useState(false)
  const [printAll, setPrintAll] = useState(false)
  const [prevStats, setPrevStats] = useState<Stats | null>(null)
  const [trendGran, setTrendGran] = useState<'auto' | Granularity>('auto')
  const [trendAreas, setTrendAreas] = useState<AreaKey[]>(['overall'])
  const [showPrevLine, setShowPrevLine] = useState(true)
  const [compareAreas, setCompareAreas] = useState<RatedArea[]>(['food', 'service', 'ambiance'])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [stats, setStats] = useState<Stats | null>(null)

  function dlt(cur: number | null | undefined, prev: number | null | undefined, unit = '', better: 'high' | 'low' = 'high') {
    if (!prevStats || cur == null || prev == null) return undefined
    const d = Math.round((cur - prev) * 10) / 10
    if (d === 0) return { text: 'no change', good: null as boolean | null }
    const up = d > 0
    return { text: `${up ? '▲' : '▼'} ${Math.abs(d)}${unit}`, good: (better === 'high' ? up : !up) as boolean | null }
  }

  function goToTab(t: string) {
    setTab(t)
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function feedbackLink(opts: { cat?: string; group?: string } = {}) {
    const p = new URLSearchParams()
    if (branchFilter !== 'all') p.set('branch', branchFilter)
    if (outletFilter !== 'all') p.set('outlet', outletFilter)
    const g = opts.group ?? groupFilter
    if (g && g !== 'all') p.set('group', g)
    if (startDate) p.set('from', startDate)
    if (endDate) p.set('to', endDate)
    if (opts.cat) p.set('cat', opts.cat)
    const q = p.toString()
    return '/dashboard/feedback' + (q ? '?' + q : '')
  }
  // The Groups tab only shows when there are event groups to look at.
  const showGroups = (stats?.groupOptions?.length ?? 0) > 0 || groupFilter !== 'all'
  const tab = tabState === 'groups' && stats && !showGroups ? 'overview' : tabState
  const matchedPreset = presetsFor().find((p) => p.from === startDate && p.to === endDate)
  const customActive = !!(startDate || endDate) && !matchedPreset
  const periodLabel =
    (matchedPreset ? matchedPreset.label : customActive ? `${startDate || 'start'} to ${endDate || 'today'}` : 'All time') +
    (branchFilter !== 'all' ? ` · ${BRANCH_NAMES[branchFilter]}` : '') +
    (outletFilter !== 'all' ? ` · ${OUTLET_NAMES[outletFilter] || outletFilter}` : '')
  // The "Right now" line in each section's explanation.
  const rightNow = stats
    ? `${stats.totalCount} ${stats.totalCount === 1 ? 'response' : 'responses'} · ${periodLabel}${groupFilter !== 'all' ? ` · ${groupFilter}` : ''}`
    : undefined
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  // Which quick-date chip is on ("today", "week"...), so it can be recalculated on the next visit.
  const [rangeKey, setRangeKey] = useState('')
  const statsRequest = useRef(0)
  const [generatingReport, setGeneratingReport] = useState(false)

  const branchComparisonRef = useRef<HTMLDivElement>(null)
  const outletComparisonRef = useRef<HTMLDivElement>(null)
  const ratingTrendRef = useRef<HTMLDivElement>(null)
  const feedbackVolumeRef = useRef<HTMLDivElement>(null)
  const npsBreakdownRef = useRef<HTMLDivElement>(null)
  const npsTrendRef = useRef<HTMLDivElement>(null)
  const driversRef = useRef<HTMLDivElement>(null)
  const howHeardRef = useRef<HTMLDivElement>(null)

  const loadStats = useCallback(async () => {
    // Only the newest request may update the screen: a slow earlier one must not overwrite it.
    const request = ++statsRequest.current
    setLoading(true)
    const params = new URLSearchParams({ branch: branchFilter, outlet: outletFilter })
    if (groupFilter !== 'all') params.set('group', groupFilter)
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)
    try {
      const res = await fetch(`/api/dashboard/stats?${params.toString()}`)
      if (request !== statsRequest.current) return
      if (res.status === 401) {
        setLoadError('Your session has ended. Please log in again.')
      } else if (!res.ok) {
        setLoadError('Could not load the numbers. Please try again.')
      } else {
        setStats(await res.json())
        setLoadError('')
      }
    } catch {
      if (request !== statsRequest.current) return
      setLoadError('Could not reach the server. Check the connection and try again.')
    }
    if (request === statsRequest.current) setLoading(false)
  }, [branchFilter, outletFilter, groupFilter, startDate, endDate])

  // The period of equal length straight before the chosen dates
  useEffect(() => {
    if (!restored || !startDate || !endDate) {
      setPrevStats(null)
      return
    }
    const days = daysBetween(startDate, endDate) + 1
    if (!(days >= 1)) {
      setPrevStats(null)
      return
    }
    const pe = addDays(startDate, -1)
    const ps = addDays(pe, -(days - 1))
    const q = new URLSearchParams({ branch: branchFilter, outlet: outletFilter, startDate: ps, endDate: pe })
    if (groupFilter !== 'all') q.set('group', groupFilter)
    let cancelled = false
    fetch(`/api/dashboard/stats?${q.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled) setPrevStats(d) })
      .catch(() => { if (!cancelled) setPrevStats(null) })
    return () => { cancelled = true }
  }, [restored, startDate, endDate, branchFilter, outletFilter, groupFilter])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('dash_state_v1')
      if (raw) {
        const v = JSON.parse(raw)
        if (v.branch === 'all' || v.branch === 'cottages' || v.branch === 'tuuti') setBranchFilter(v.branch)
        if (typeof v.outlet === 'string') setOutletFilter(v.outlet)
        if (typeof v.group === 'string') setGroupFilter(v.group)
        // A chosen chip ("Today", "This week"...) is recalculated, so it is never a stale date.
        const chip = typeof v.range === 'string' ? presetsFor().find((p) => p.key === v.range) : undefined
        if (chip) {
          setStartDate(chip.from)
          setEndDate(chip.to)
          setRangeKey(chip.key)
        } else {
          if (typeof v.start === 'string') setStartDate(v.start)
          if (typeof v.end === 'string') setEndDate(v.end)
        }
        if (['overview', 'trends', 'people', 'groups', 'comments', 'compare'].includes(v.tab)) setTab(v.tab)
      }
    } catch {}
    setRestored(true)
  }, [])

  useEffect(() => {
    if (!restored) return
    try {
      localStorage.setItem('dash_state_v1', JSON.stringify({
        tab, branch: branchFilter, outlet: outletFilter, group: groupFilter, start: startDate, end: endDate, range: rangeKey,
      }))
    } catch {}
  }, [restored, tab, branchFilter, outletFilter, groupFilter, startDate, endDate, rangeKey])

  useEffect(() => {
    if (!restored) return
    loadStats()
  }, [loadStats, restored])

  useEffect(() => {
    const onRefresh = () => { loadStats() }
    window.addEventListener('dashboard-refresh', onRefresh)
    return () => window.removeEventListener('dashboard-refresh', onRefresh)
  }, [loadStats])

  async function handleDownloadReport() {
    if (!stats) return
    setGeneratingReport(true)
    // Show every tab for a moment so the charts can be captured for the PDF
    setPrintAll(true)
    await new Promise((r) => setTimeout(r, 900))
    try {
      const { default: JsPDF } = await import('jspdf')
      const html2canvas = (await import('html2canvas')).default
      const { default: autoTable } = await import('jspdf-autotable')

      const doc = new JsPDF({ unit: 'pt', format: 'a4' })
      const pageWidth = doc.internal.pageSize.getWidth()
      const pageHeight = doc.internal.pageSize.getHeight()
      const margin = 44
      const contentWidth = pageWidth - margin * 2
      let y = margin

      const BROWN = '#3E2723'
      const BROWN_LIGHT = '#5D4037'
      const ORANGE = '#BF6B34'
      const ORANGE_LIGHT = '#D68A52'
      const BEIGE = '#F3E5D3'
      const BEIGE_LIGHT = '#FAF3E9'
      const CREAM = '#FFFDF9'
      const CAPTION = '#8a7266'

      let logoDataUrl: string | null = null
      try {
        const logoRes = await fetch('/logo.png')
        const logoBlob = await logoRes.blob()
        logoDataUrl = await new Promise((resolve) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve(reader.result as string)
          reader.readAsDataURL(logoBlob)
        })
      } catch {
        // Logo is optional
      }

      function ensureSpace(height: number) {
        if (y + height > pageHeight - margin - 20) {
          doc.addPage()
          y = margin
        }
      }

      function addSectionHeader(text: string) {
        ensureSpace(30)
        doc.setFillColor(ORANGE)
        doc.roundedRect(margin, y - 12, 4, 16, 1, 1, 'F')
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.setTextColor(BROWN)
        doc.text(text, margin + 12, y)
        y += 20
      }

      function addLine(text: string, opts?: { bold?: boolean; italic?: boolean; size?: number; color?: string }) {
        doc.setFont('helvetica', opts?.italic ? 'italic' : opts?.bold ? 'bold' : 'normal')
        doc.setFontSize(opts?.size || 10)
        const lines = doc.splitTextToSize(pdfSafe(text), contentWidth)
        const height = lines.length * (opts?.size ? opts.size * 1.35 : 14)
        ensureSpace(height)
        doc.setTextColor(opts?.color || BROWN_LIGHT)
        doc.text(lines, margin, y)
        y += height
      }

      function addStatCards(cards: { label: string; value: string }[]) {
        const gap = 8
        const cardWidth = (contentWidth - gap * (cards.length - 1)) / cards.length
        const cardHeight = 54
        ensureSpace(cardHeight + 14)
        cards.forEach((c, i) => {
          const x = margin + i * (cardWidth + gap)
          doc.setFillColor(CREAM)
          doc.setDrawColor(BEIGE)
          doc.roundedRect(x, y, cardWidth, cardHeight, 6, 6, 'FD')
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(15)
          doc.setTextColor(BROWN)
          doc.text(c.value, x + cardWidth / 2, y + 26, { align: 'center' })
          doc.setFont('helvetica', 'normal')
          doc.setFontSize(7.5)
          doc.setTextColor(CAPTION)
          const labelLines = doc.splitTextToSize(c.label, cardWidth - 10)
          doc.text(labelLines, x + cardWidth / 2, y + 40, { align: 'center' })
        })
        y += cardHeight + 16
      }

      function addAlertBox(text: string) {
        ensureSpace(40)
        const lines = doc.splitTextToSize(text, contentWidth - 20)
        const boxHeight = lines.length * 13 + 16
        doc.setFillColor('#FDF0E4')
        doc.setDrawColor(ORANGE)
        doc.roundedRect(margin, y, contentWidth, boxHeight, 6, 6, 'FD')
        doc.setFillColor(ORANGE)
        doc.roundedRect(margin + 10, y + 10, 4, boxHeight - 20, 1, 1, 'F')
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9.5)
        doc.setTextColor(BROWN)
        doc.text(lines, margin + 22, y + 18)
        y += boxHeight + 16
      }

      function addNpsBreakdownVisual() {
        const total = stats!.nps.promoters + stats!.nps.passives + stats!.nps.detractors
        const boxHeight = total > 0 ? 100 : 60
        ensureSpace(boxHeight + 16)
        doc.setFillColor(CREAM)
        doc.setDrawColor(BEIGE)
        doc.roundedRect(margin, y, contentWidth, boxHeight, 6, 6, 'FD')

        doc.setFont('helvetica', 'bold')
        doc.setFontSize(11)
        doc.setTextColor(BROWN)
        doc.text('NPS Breakdown', margin + 14, y + 20)

        doc.setFont('helvetica', 'normal')
        doc.setFontSize(9)
        doc.setTextColor(CAPTION)
        doc.text(
          stats!.nps.responses > 0
            ? `Score: ${stats!.nps.score} (${npsLabel(stats!.nps.score)}) from ${stats!.nps.responses} responses`
            : 'No NPS responses yet',
          margin + 14,
          y + 34
        )

        if (total > 0) {
          const barX = margin + 14
          const barY = y + 46
          const barWidth = contentWidth - 28
          const barHeight = 16
          const promoWidth = (stats!.nps.promoters / total) * barWidth
          const passWidth = (stats!.nps.passives / total) * barWidth
          const detrWidth = (stats!.nps.detractors / total) * barWidth

          doc.setFillColor(ORANGE)
          doc.rect(barX, barY, promoWidth, barHeight, 'F')
          doc.setFillColor(ORANGE_LIGHT)
          doc.rect(barX + promoWidth, barY, passWidth, barHeight, 'F')
          doc.setFillColor(BROWN)
          doc.rect(barX + promoWidth + passWidth, barY, detrWidth, barHeight, 'F')

          const legendY = barY + barHeight + 20
          const legendItems = [
            { label: `Promoters (9-10): ${stats!.nps.promoters}`, color: ORANGE },
            { label: `Passives (7-8): ${stats!.nps.passives}`, color: ORANGE_LIGHT },
            { label: `Detractors (0-6): ${stats!.nps.detractors}`, color: BROWN },
          ]
          let lx = barX
          doc.setFontSize(8.5)
          legendItems.forEach((item) => {
            doc.setFillColor(item.color)
            doc.rect(lx, legendY - 8, 8, 8, 'F')
            doc.setTextColor(BROWN_LIGHT)
            doc.text(item.label, lx + 12, legendY)
            lx += doc.getTextWidth(item.label) + 34
          })
        }

        y += boxHeight + 16
      }

      function addEntryCard(blocks: { text: string; bold?: boolean; italic?: boolean; size?: number; color?: string }[]) {
        const size = 9
        doc.setFontSize(size)
        const wrapped = blocks.map((b) => doc.splitTextToSize(pdfSafe(b.text), contentWidth - 20))
        const totalLines = wrapped.reduce((sum, l) => sum + l.length, 0)
        const cardHeight = totalLines * 12 + 16
        ensureSpace(cardHeight + 8)
        doc.setFillColor(BEIGE_LIGHT)
        doc.setDrawColor(BEIGE)
        doc.roundedRect(margin, y, contentWidth, cardHeight, 5, 5, 'FD')
        let cy = y + 14
        blocks.forEach((b, i) => {
          doc.setFont('helvetica', b.italic ? 'italic' : b.bold ? 'bold' : 'normal')
          doc.setFontSize(b.size || size)
          doc.setTextColor(b.color || BROWN_LIGHT)
          doc.text(wrapped[i], margin + 10, cy)
          cy += wrapped[i].length * 12
        })
        y += cardHeight + 8
      }

      function drawPageChrome(pageNum: number, pageCount: number) {
        doc.setDrawColor(BEIGE)
        doc.setLineWidth(0.5)
        doc.line(margin, margin - 20, pageWidth - margin, margin - 20)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(8)
        doc.setTextColor(ORANGE)
        doc.text('F&B GUEST FEEDBACK REPORT', margin, margin - 26)
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(CAPTION)
        doc.text(`Page ${pageNum} of ${pageCount}`, pageWidth - margin, pageHeight - 24, { align: 'right' })
      }

      // === COVER PAGE ===
      doc.setFillColor(BEIGE)
      doc.rect(0, 0, pageWidth, pageHeight, 'F')
      doc.setFillColor(BROWN)
      doc.rect(0, 0, pageWidth, 10, 'F')
      doc.setFillColor(ORANGE)
      doc.rect(0, pageHeight - 10, pageWidth, 10, 'F')

      if (logoDataUrl) {
        doc.addImage(logoDataUrl, 'PNG', pageWidth / 2 - 75, 110, 150, 75)
      }

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(24)
      doc.setTextColor(BROWN)
      doc.text('F&B Guest Feedback Report', pageWidth / 2, 232, { align: 'center' })

      doc.setDrawColor(ORANGE)
      doc.setLineWidth(1.5)
      doc.line(pageWidth / 2 - 40, 244, pageWidth / 2 + 40, 244)

      const scopeLine = `${branchFilter === 'all' ? 'All Branches' : BRANCH_NAMES[branchFilter]}  ·  ${
        outletFilter === 'all' ? 'All Outlets' : OUTLET_NAMES[outletFilter]
      }`
      const dateLine =
        startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Now'}` : 'All-time (no date filter)'

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(12)
      doc.setTextColor(BROWN_LIGHT)
      doc.text(scopeLine, pageWidth / 2, 268, { align: 'center' })
      doc.setFontSize(10)
      doc.setTextColor(CAPTION)
      doc.text(dateLine, pageWidth / 2, 286, { align: 'center' })

      doc.setFillColor(CREAM)
      doc.roundedRect(pageWidth / 2 - 100, 320, 200, 60, 8, 8, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(20)
      doc.setTextColor(ORANGE)
      doc.text(`${stats.avgOverall || '-'} / 5`, pageWidth / 2, 350, { align: 'center' })
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(CAPTION)
      doc.text('OVERALL RATING THIS PERIOD', pageWidth / 2, 366, { align: 'center' })

      doc.setFontSize(9)
      doc.setTextColor(CAPTION)
      doc.text(`Generated ${fmtDateTime(new Date())}`, pageWidth / 2, pageHeight - 40, { align: 'center' })

      doc.addPage()
      y = margin

      // === EXECUTIVE SUMMARY ===
      addSectionHeader('Executive Summary')
      addStatCards([
        { label: 'Total Feedback', value: String(stats.totalCount) },
        { label: 'Overall Avg', value: `${stats.avgOverall || '-'}/5` },
        { label: `NPS (${stats.nps.responses})`, value: String(stats.nps.score ?? '-') },
        { label: `CSAT (${stats.csat.totalRatings})`, value: stats.csat.percent != null ? `${stats.csat.percent}%` : '-' },
        { label: 'Repeat Guests', value: String(stats.repeatGuestCount) },
      ])
      if (stats.lowestCategory) {
        addAlertBox(
          `Lowest-scoring area: ${stats.lowestCategory.label} at ${stats.lowestCategory.value}/5 — worth prioritizing this period.`
        )
      }

      // === ALL-TIME OVERALL EXPERIENCE ===
      ensureSpace(120)
      addSectionHeader('All-Time Overall Experience (Unfiltered)')
      addLine('Combines all 7 rating categories across every submission ever received, regardless of the filters above.', {
        size: 8.5,
        italic: true,
        color: CAPTION,
      })
      y += 4
      const bigCardHeight = 70
      ensureSpace(bigCardHeight + 10)
      doc.setFillColor(BROWN)
      doc.roundedRect(margin, y, contentWidth, bigCardHeight, 8, 8, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(24)
      doc.setTextColor(CREAM)
      doc.text(`${stats.grandAverageOverall.avg || '-'}`, margin + 20, y + 42)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(BEIGE)
      doc.text(`/ 5  ·  ${stats.grandAverageOverall.count} reviews all-time`, margin + 20, y + 58)

      let bx = margin + 170
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(ORANGE_LIGHT)
      doc.text('BY BRANCH', bx, y + 20)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(CREAM)
      let by = y + 34
      stats.grandAverageByBranch.forEach((b) => {
        doc.text(`${BRANCH_NAMES[b.branch] || b.branch}: ${b.avg || '-'}/5 (${b.count})`, bx, by)
        by += 13
      })

      bx = margin + 350
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(ORANGE_LIGHT)
      doc.text('BY OUTLET', bx, y + 20)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8.5)
      doc.setTextColor(CREAM)
      by = y + 34
      if (stats.grandAverageByOutlet.length === 0) {
        doc.text('No outlet data yet.', bx, by)
      } else {
        stats.grandAverageByOutlet.forEach((o) => {
          doc.text(`${OUTLET_NAMES[o.outlet] || o.outlet}: ${o.avg || '-'}/5`, bx, by)
          by += 13
        })
      }
      y += bigCardHeight + 20

      // === CHARTS ===
      doc.addPage()
      y = margin
      addSectionHeader('Visual Breakdown')

      async function addChart(ref: React.RefObject<HTMLDivElement | null>, caption: string) {
        if (!ref.current) return
        try {
          const canvas = await html2canvas(ref.current, {
            backgroundColor: '#FAF3E9',
            scale: 2,
            onclone: (clonedDoc) => {
              // html2canvas can't parse modern CSS color functions (e.g. oklch),
              // which some Tailwind v4 defaults use elsewhere on the page even
              // though our own components use plain hex. Strip any stylesheet
              // rules using unsupported color functions from the cloned document
              // used for rendering, so they can't interfere with this capture.
              const styleSheets = Array.from(clonedDoc.styleSheets)
              styleSheets.forEach((sheet) => {
                try {
                  const rules = sheet.cssRules
                  for (let i = rules.length - 1; i >= 0; i--) {
                    const ruleText = rules[i].cssText || ''
                    if (ruleText.includes('oklch') || ruleText.includes('lab(') || ruleText.includes('lch(')) {
                      sheet.deleteRule(i)
                    }
                  }
                } catch {
                  // Cross-origin or inaccessible stylesheet - skip it
                }
              })
            },
          })
          const imgData = canvas.toDataURL('image/png')
          const imgWidth = contentWidth
          const imgHeight = (canvas.height / canvas.width) * imgWidth
          ensureSpace(imgHeight + 34)
          doc.setFillColor(CREAM)
          doc.setDrawColor(BEIGE)
          doc.roundedRect(margin, y, imgWidth, imgHeight + 6, 6, 6, 'FD')
          doc.addImage(imgData, 'PNG', margin + 3, y + 3, imgWidth - 6, imgHeight)
          y += imgHeight + 10
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(8.5)
          doc.setTextColor(CAPTION)
          const capLines = doc.splitTextToSize(caption, contentWidth)
          doc.text(capLines, margin, y)
          y += capLines.length * 11 + 12
        } catch (chartErr) {
          console.error('Chart capture failed for:', caption, chartErr)
          ensureSpace(40)
          doc.setFillColor(BEIGE_LIGHT)
          doc.setDrawColor(BEIGE)
          doc.roundedRect(margin, y, contentWidth, 30, 6, 6, 'FD')
          doc.setFont('helvetica', 'italic')
          doc.setFontSize(8.5)
          doc.setTextColor(CAPTION)
          doc.text('(Chart could not be captured - see live dashboard)', margin + 10, y + 18)
          y += 40
        }
      }

      await addChart(branchComparisonRef, 'Branch Comparison — average rating by area, with the number of responses beside each name.')
      await addChart(outletComparisonRef, 'Outlet Comparison — the same areas, broken out by outlet.')
      await addChart(ratingTrendRef, `Rating Trend — average rating per ${perWord} across the selected period.`)
      await addChart(feedbackVolumeRef, `Feedback Volume — number of submissions received per ${perWord}.`)
      addNpsBreakdownVisual()
      await addChart(npsTrendRef, 'NPS Trend — Net Promoter Score over time.')
      await addChart(driversRef, 'What Drives NPS — which areas move most closely with the recommend score.')
      await addChart(howHeardRef, 'How guests report hearing about Ekwena.')

      // === STAFF LEADERBOARD ===
      doc.addPage()
      y = margin
      addSectionHeader('Staff Leaderboard (Who Served You)')
      if (stats.staffLeaderboard.length > 0) {
        autoTable(doc, {
          startY: y,
          head: [['Rank', 'Staff', 'Avg Rating', 'Food', 'Service', 'Ambiance', 'Reviews']],
          body: stats.staffLeaderboard.map((s, i) => [s.ranked ? `#${i + 1}` : '—', pdfSafe(s.name), `${s.avgOverall}/5`, s.avgFood, s.avgService, s.avgAmbiance, s.count]),
          margin: { left: margin, right: margin },
          theme: 'striped',
          styles: { font: 'helvetica', fontSize: 9, textColor: BROWN, cellPadding: 6 },
          headStyles: { fillColor: BROWN, textColor: CREAM, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: BEIGE_LIGHT },
        })
        // @ts-expect-error - lastAutoTable is added to the doc instance by the plugin at runtime
        y = doc.lastAutoTable.finalY + 24
      } else {
        addLine('No "Who Served You" data yet.', { italic: true, color: CAPTION })
        y += 10
      }

      // === DATA COLLECTION VOLUME ===
      ensureSpace(60)
      addSectionHeader('Data Collection Volume')
      if (stats.collectionVolume.length > 0) {
        autoTable(doc, {
          startY: y,
          head: [['Staff', 'Submissions Collected']],
          body: stats.collectionVolume.map((c) => [pdfSafe(c.name), c.count]),
          margin: { left: margin, right: margin },
          theme: 'striped',
          styles: { font: 'helvetica', fontSize: 9, textColor: BROWN, cellPadding: 6 },
          headStyles: { fillColor: ORANGE, textColor: CREAM, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: BEIGE_LIGHT },
        })
        // @ts-expect-error - lastAutoTable is added to the doc instance by the plugin at runtime
        y = doc.lastAutoTable.finalY + 20
      } else {
        addLine('No collection data yet.', { italic: true, color: CAPTION })
      }

      // === GROUP SUMMARY ===
      if ((stats.groupSummary || []).length > 0) {
        ensureSpace(80)
        addSectionHeader('Group Summary')
        autoTable(doc, {
          startY: y,
          head: [['Group', 'Responses', 'Avg Rating', 'NPS']],
          body: stats.groupSummary.map((g) => [pdfSafe(g.name), g.responses, `${g.avgOverall}/5`, g.nps ?? '-']),
          margin: { left: margin, right: margin },
          theme: 'striped',
          styles: { font: 'helvetica', fontSize: 9, textColor: BROWN, cellPadding: 6 },
          headStyles: { fillColor: BROWN, textColor: CREAM, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: BEIGE_LIGHT },
        })
        // @ts-expect-error - lastAutoTable is added to the doc instance by the plugin at runtime
        y = doc.lastAutoTable.finalY + 20
      }

      // === COMMENT THEMES ===
      const themes = themeReport(stats.commentThemes, prevStats?.commentThemes.themes)
      if (themes.rows.length > 0) {
        ensureSpace(100)
        addSectionHeader('Comment Themes')
        addLine(themes.summary, { size: 8.5, italic: true, color: CAPTION })
        autoTable(doc, {
          startY: y,
          head: [['Theme', 'Mentions', 'Period before', 'Unhappy', 'Happy']],
          body: themes.rows.map((t) => [t.label, t.mentions, t.before ?? '-', t.unhappy, t.mentions - t.unhappy]),
          margin: { left: margin, right: margin },
          theme: 'striped',
          styles: { font: 'helvetica', fontSize: 9, textColor: BROWN, cellPadding: 6 },
          headStyles: { fillColor: BROWN, textColor: CREAM, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: BEIGE_LIGHT },
        })
        // @ts-expect-error - lastAutoTable is added to the doc instance by the plugin at runtime
        y = doc.lastAutoTable.finalY + 20
      }

      // === BEST FEEDBACK ===
      doc.addPage()
      y = margin
      addSectionHeader(`Best Feedback (${stats.bestFeedbackCount} standout reviews)`)
      if (stats.bestFeedback.length === 0) {
        addLine('No standout 4-5 star reviews yet.', { italic: true, color: CAPTION })
      } else {
        stats.bestFeedback.slice(0, 15).forEach((n) => {
          const blocks: { text: string; bold?: boolean; italic?: boolean; size?: number; color?: string }[] = [
            {
              text: `${BRANCH_NAMES[n.branch] || n.branch}${n.outlet ? ' · ' + (OUTLET_NAMES[n.outlet] || n.outlet) : ''}${n.groupName ? ' · ' + n.groupName : ''}  —  ${fmtDate(n.createdAt, {}, 'en-GB')}`,
              bold: true,
              color: GOOD,
            },
            {
              text: `Food ${n.foodRating}/5  Service ${n.serviceRating}/5  Ambiance ${n.ambianceRating}/5${n.npsScore != null ? '  ·  NPS ' + n.npsScore : ''}`,
            },
          ]
          if (n.comment) blocks.push({ text: `“${n.comment}”`, italic: true, color: BROWN })
          addEntryCard(blocks)
        })
        if (stats.bestFeedbackCount > 15) {
          addLine(`...and ${stats.bestFeedbackCount - 15} more. See the live dashboard for the full list.`, {
            size: 8.5,
            italic: true,
            color: CAPTION,
          })
        }
      }

      // === NEEDS ATTENTION ===
      doc.addPage()
      y = margin
      addSectionHeader(`Needs Attention (${stats.needsAttentionCount} open)`)
      if (stats.needsAttention.length === 0) {
        addLine('Nothing flagged in this period — great work!', { italic: true, color: CAPTION })
      } else {
        stats.needsAttention.slice(0, 15).forEach((n) => {
          const blocks: { text: string; bold?: boolean; italic?: boolean; size?: number; color?: string }[] = [
            {
              text: `${BRANCH_NAMES[n.branch] || n.branch}${n.outlet ? ' · ' + (OUTLET_NAMES[n.outlet] || n.outlet) : ''}${n.groupName ? ' · ' + n.groupName : ''}  —  ${fmtDate(n.createdAt, {}, 'en-GB')}`,
              bold: true,
              color: ORANGE,
            },
            {
              text: `Food ${n.foodRating}/5  Service ${n.serviceRating}/5  Ambiance ${n.ambianceRating}/5${n.npsScore != null ? '  ·  NPS ' + n.npsScore : ''}`,
            },
          ]
          if (n.comment) blocks.push({ text: `“${n.comment}”`, italic: true, color: BROWN })
          addEntryCard(blocks)
        })
        if (stats.needsAttentionCount > 15) {
          addLine(`...and ${stats.needsAttentionCount - 15} more. See the live dashboard for the full list.`, {
            size: 8.5,
            italic: true,
            color: CAPTION,
          })
        }
      }

      // === STAFF ROSTER CHANGES ===
      ensureSpace(50)
      addSectionHeader('Staff Roster Changes')
      try {
        const params = new URLSearchParams()
        if (startDate) params.set('startDate', startDate)
        if (endDate) params.set('endDate', endDate)
        const rosterRes = await fetch(`/api/roster/history?${params.toString()}`)
        const rosterData = await rosterRes.json()
        const changes = rosterData.changes || []
        if (changes.length === 0) {
          addLine('No staff roster changes recorded in this period.', { italic: true, color: CAPTION })
        } else {
          changes.forEach((c: { name: string; roleGroup: string; action: string; createdAt: string }) => {
            const color = c.action === 'added' ? GOOD : LOW
            addLine(`${fmtDate(c.createdAt, {}, 'en-GB')}  —  ${c.name} (${c.roleGroup}) was ${c.action}`, {
              size: 9,
              color,
            })
          })
        }
      } catch {
        addLine('Could not load roster change history.', { italic: true, color: CAPTION })
      }
      y += 10

      // === RECENT COMMENTS ===
      ensureSpace(50)
      addSectionHeader('Recent Comments')
      if (stats.recentComments.length === 0) {
        addLine('No comments in this period.', { italic: true, color: CAPTION })
      } else {
        stats.recentComments.forEach((c) => {
          addEntryCard([
            {
              text: `${BRANCH_NAMES[c.branch] || c.branch}${c.outlet ? ' · ' + (OUTLET_NAMES[c.outlet] || c.outlet) : ''}  —  ${fmtDate(c.createdAt, {}, 'en-GB')}`,
              bold: true,
              color: ORANGE,
            },
            { text: `“${c.comment}”`, italic: true, color: BROWN },
            {
              text: `Food ${c.foodRating}/5  Service ${c.serviceRating}/5  Ambiance ${c.ambianceRating}/5${c.servedBy ? '  ·  Served by ' + c.servedBy : ''}`,
              size: 8,
              color: CAPTION,
            },
          ])
        })
      }

      // === HOW THE NUMBERS ARE WORKED OUT ===
      doc.addPage()
      y = margin
      addSectionHeader('How these numbers are worked out')
      Object.values(HELP as Record<string, HelpEntry>).forEach((entry) => {
        ensureSpace(60) // keep a title with the start of its text
        addLine(entry.title, { bold: true, size: 10, color: BROWN })
        HELP_LINES.forEach(([label, key]) => addLine(`${label}: ${entry[key]}`, { size: 8.5 }))
        y += 8
      })

      // === PAGE CHROME (skip cover page) ===
      const pageCount = doc.getNumberOfPages()
      for (let i = 2; i <= pageCount; i++) {
        doc.setPage(i)
        drawPageChrome(i - 1, pageCount - 1)
      }

      doc.save(`fb-guest-feedback-report-${todayNairobi()}.pdf`)
    } catch (err) {
      console.error('Report generation failed', err)
      const message = err instanceof Error ? err.message : String(err)
      alert('Report generation failed: ' + message)
    } finally {
      setGeneratingReport(false)
      setPrintAll(false)
    }
  }
  // Day, week or month points. "Auto" picks what stays readable for the length of the range.
  const trendDays = stats?.trend.length ?? 0
  const granularity: Granularity = trendGran === 'auto' ? autoGranularity(trendDays) : trendGran
  const trendFormatted = stats ? ratingPoints(stats.trend, granularity) : []
  const prevOverall = prevStats && stats ? previousOverall(prevStats.trend, granularity) : null
  const trendWithPrev = trendFormatted.map((p, i) => ({ ...p, previous: prevOverall ? prevOverall[i] ?? null : null }))
  const prevCounts = prevStats && stats ? previousCounts(prevStats.trend, granularity) : null
  const volumeData = trendFormatted.map((p, i) => ({ ...p, previousCount: prevCounts ? prevCounts[i] ?? null : null }))
  const hasPrevLine = !!prevOverall && prevOverall.some((v) => v != null)
  const prevNpsLine = prevStats && stats ? previousNps(prevStats.npsTrend, granularity) : null
  const npsTrendFormatted = (stats ? npsPoints(stats.npsTrend, granularity) : []).map((p, i) => ({
    ...p,
    previous: prevNpsLine ? prevNpsLine[i] ?? null : null,
  }))
  const hasPrevNps = !!prevNpsLine && prevNpsLine.some((v) => v != null)
  // Whole-period NPS against the period before, e.g. "Previous period: 35 (▲ 7)".
  const prevScore = prevStats?.nps.score
  const npsChange = stats?.nps.score != null && prevScore != null ? stats.nps.score - prevScore : null
  const perWord = granularity === 'day' ? 'day' : granularity
  // Busy times. An average from only a few responses is not trustworthy, so it is left off the line.
  const weekdayData = (stats?.byWeekday ?? []).map((d) => ({
    ...d,
    avg: d.count >= MIN_FOR_AVERAGE ? d.avgOverall : null,
  }))
  const hourRows = stats?.byHour ?? []
  const firstHour = hourRows.findIndex((h) => h.count > 0)
  const lastHour = hourRows.reduce((last, h, i) => (h.count > 0 ? i : last), -1)
  const hourData = (firstHour === -1 ? [] : hourRows.slice(firstHour, lastHour + 1)).map((h) => ({
    ...h,
    label: `${String(h.hour).padStart(2, '0')}:00`,
    avg: h.count >= MIN_FOR_AVERAGE ? h.avgOverall : null,
  }))
  const busiestDay = weekdayData.reduce((best, d) => (d.count > (best?.count ?? 0) ? d : best), null as (typeof weekdayData)[number] | null)
  const busiestHour = hourData.reduce((best, h) => (h.count > (best?.count ?? 0) ? h : best), null as (typeof hourData)[number] | null)
  const bestDay = weekdayData.reduce((best, d) => (d.avg != null && d.avg > (best?.avg ?? 0) ? d : best), null as (typeof weekdayData)[number] | null)
  const shownAreas = AREAS.filter((a) => trendAreas.includes(a.key))

  const branchComparisonFormatted = stats?.branchComparison.map((b) => ({
    ...b,
    label: `${BRANCH_NAMES[b.branch] || b.branch} (${b.count})`,
  }))

  const outletComparisonFormatted = stats?.outletComparison.map((o) => ({
    ...o,
    label: `${OUTLET_NAMES[o.outlet] || o.outlet} (${o.count})`,
  }))
  const comparedAreas = RATED_AREAS.filter((a) => compareAreas.includes(a.key))
  const starsOf = (key: RatedArea) => stats?.starSpread.find((r) => r.key === key)?.stars ?? [0, 0, 0, 0, 0]
  const howHeardTotal = stats?.howHeard.reduce((a, h) => a + h.count, 0) ?? 0
  const collectedTotal = stats?.collectionVolume.reduce((a, c) => a + c.count, 0) ?? 0

  return (
    <main className="min-h-screen bg-beige-light p-4 md:p-8">
      <div className="max-w-5xl mx-auto flex flex-col gap-8">
        <div>
          <h1 className="text-2xl font-heading text-brown">Analytics</h1>
          <p className="text-xs text-brown-light font-body">Welcome, {managerName}</p>
        </div>

        <div className="bg-cream rounded-2xl p-4 shadow-sm flex flex-col gap-3">
          <div className="flex gap-2 flex-wrap">
            {(['all', 'cottages', 'tuuti'] as const).map((b) => (
              <button
                key={b}
                onClick={() => setBranchFilter(b)}
                className={`px-4 py-2 rounded-full font-body text-sm font-semibold transition ${
                  branchFilter === b ? 'bg-orange text-cream' : 'bg-beige-light text-brown-light hover:bg-beige'
                }`}
              >
                {b === 'all' ? 'All Branches' : BRANCH_NAMES[b]}
              </button>
            ))}
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setOutletFilter('all')}
              className={`px-3 py-1.5 rounded-full font-body text-xs font-semibold transition ${
                outletFilter === 'all' ? 'bg-brown text-cream' : 'bg-beige-light text-brown-light hover:bg-beige'
              }`}
            >
              All Outlets
            </button>
            {Object.entries(OUTLET_NAMES).map(([value, label]) => (
              <button
                key={value}
                onClick={() => setOutletFilter(value)}
                className={`px-3 py-1.5 rounded-full font-body text-xs font-semibold transition ${
                  outletFilter === value ? 'bg-brown text-cream' : 'bg-beige-light text-brown-light hover:bg-beige'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {(stats?.groupOptions?.length ?? 0) > 0 && (
            <div className="flex gap-2 items-center flex-wrap">
              <label className="text-xs text-brown-light font-body">Group</label>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="rounded-full border border-beige px-3 py-1.5 text-xs font-body text-brown bg-cream focus:outline-none focus:border-orange"
              >
                <option value="all">All groups</option>
                {stats?.groupOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          )}
          <QuickDates from={startDate} to={endDate} onChange={(f, t, key) => { setStartDate(f); setEndDate(t); setRangeKey(key || '') }} />
          {!(customOpen || customActive) && (
            <button
              type="button"
              onClick={() => setCustomOpen(true)}
              className="self-start text-xs text-brown-light underline font-body"
            >
              Custom dates
            </button>
          )}
          {(customOpen || customActive) && (
          <div className="flex gap-2 items-center flex-wrap">
            <label className="text-xs text-brown-light font-body">From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setRangeKey('') }}
              className="min-w-0 flex-1 sm:flex-none rounded-full border border-beige px-3 py-1.5 text-xs font-body text-brown bg-cream focus:outline-none focus:border-orange"
            />
            <label className="text-xs text-brown-light font-body">To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setRangeKey('') }}
              className="min-w-0 flex-1 sm:flex-none rounded-full border border-beige px-3 py-1.5 text-xs font-body text-brown bg-cream focus:outline-none focus:border-orange"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => { setStartDate(''); setEndDate(''); setRangeKey('') }}
                className="text-xs text-brown-light underline font-body"
              >
                Clear dates
              </button>
            )}
          </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <a
              href="/dashboard/feedback"
              className="flex items-center justify-center gap-1.5 bg-cream border border-brown/30 text-brown px-4 py-2 rounded-full font-body text-sm font-semibold hover:bg-beige-light transition"
            >
              <List size={16} /> All Feedback
            </a>
            <a
              href="/dashboard/qr"
              className="flex items-center justify-center gap-1.5 bg-orange text-cream px-4 py-2 rounded-full font-body text-sm font-semibold hover:bg-orange-light transition"
            >
              <QrCode size={16} /> QR Codes
            </a>
            <button
              onClick={handleDownloadReport}
              disabled={generatingReport || loading || !stats}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 bg-brown text-cream px-4 py-2 rounded-full font-body text-sm font-semibold hover:bg-brown-light transition disabled:opacity-50"
            >
              <FileDown size={16} /> {generatingReport ? 'Generating Report...' : 'Download Report (PDF)'}
            </button>
          </div>
        </div>

        <Tabs
          tabs={[
            { key: 'overview', label: 'Overview' },
            { key: 'trends', label: 'Trends' },
            { key: 'people', label: 'Guests & Staff', short: 'People' },
            ...(showGroups ? [{ key: 'groups', label: 'Groups' }] : []),
            { key: 'comments', label: 'Comments' },
            { key: 'compare', label: 'Compare' },
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === 'compare' ? (
          <CompareTab />
        ) : !stats ? (
          loadError ? (
            <div className="bg-red-50 border border-red-300 text-red-800 rounded-2xl px-4 py-3 font-body text-sm flex items-center justify-between gap-3">
              <span>{loadError}</span>
              <button onClick={loadStats} disabled={loading} className="shrink-0 underline font-semibold disabled:opacity-50">
                {loading ? 'Trying...' : 'Try again'}
              </button>
            </div>
          ) : (
            <p className="text-brown-light font-body">Loading stats...</p>
          )
        ) : (
          <>
            {loadError && (
              <div className="bg-red-50 border border-red-300 text-red-800 rounded-2xl px-4 py-3 font-body text-sm flex items-center justify-between gap-3">
                <span>{loadError} These numbers may be out of date.</span>
                <button onClick={loadStats} disabled={loading} className="shrink-0 underline font-semibold disabled:opacity-50">
                  {loading ? 'Trying...' : 'Try again'}
                </button>
              </div>
            )}
            {loading && <p className="text-xs text-brown-light font-body">Updating...</p>}
            {(tab === 'overview' || printAll) && (
              <>
              {stats.needsAttentionCount > 0 && (
                <button
                  onClick={() => setTab('comments')}
                  className="w-full flex items-center justify-between gap-3 bg-red-50 border border-red-300 text-red-800 rounded-2xl px-4 py-3 text-left font-body text-sm"
                >
                  <span>
                    <strong>{stats.needsAttentionCount}</strong>{' '}
                    {stats.needsAttentionCount === 1 ? 'feedback needs' : 'feedback need'} attention
                  </span>
                  <span className="font-semibold underline whitespace-nowrap">View</span>
                </button>
              )}
            <p className="font-body text-sm text-brown bg-cream rounded-2xl px-4 py-3 shadow-sm">
              <span className="font-semibold">{periodLabel}:</span>{' '}
              {stats.totalCount} {stats.totalCount === 1 ? 'response' : 'responses'}
              {stats.avgOverall ? `, average ${stats.avgOverall}/5` : ''}
              {stats.nps.score != null ? `, NPS ${stats.nps.score}` : ''}
              {stats.needsAttentionCount > 0 ? `, ${stats.needsAttentionCount} need attention` : ', nothing needs attention'}.
            </p>

            <div className="flex flex-col gap-3">
            <SectionTitle help="cards" now={rightNow}>Headline numbers</SectionTitle>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <StatCard icon={<MessageSquare size={20} />} label="Total Feedback" value={stats.totalCount} tip={totalTip(stats.totalCount, stats.commentThemes.withComments, prevStats?.totalCount)} href={feedbackLink()} delta={dlt(stats.totalCount, prevStats?.totalCount)} />
              <StatCard icon={<Star size={20} />} label="Overall Avg" value={stats.avgOverall || '—'} tip={overallTip(stats.avgOverall, stats.avgFoodQuality, stats.avgService, stats.avgGeneralAmbiance, prevStats?.avgOverall)} onClick={() => goToTab('trends')} delta={dlt(stats.avgOverall || null, prevStats?.avgOverall || null)} />
              <StatCard
                icon={<ThumbsUp size={20} />}
                tip={npsTip(stats.nps, prevStats?.nps.score)}
                label={`NPS (${stats.nps.responses} resp.)`}
                value={stats.nps.score ?? '—'}
                onClick={() => goToTab('trends')}
                delta={dlt(stats.nps.score, prevStats?.nps.score)}
              />
              <StatCard
                icon={<Smile size={20} />}
                tip={csatTip(stats.csat.satisfiedCount, stats.csat.totalRatings, stats.csat.percent, prevStats?.csat.percent)}
                label={`CSAT (${stats.csat.totalRatings} ratings)`}
                value={stats.csat.percent != null ? `${stats.csat.percent}%` : '—'}
                onClick={() => goToTab('trends')}
                delta={dlt(stats.csat.percent, prevStats?.csat.percent, ' pts')}
              />
              <StatCard icon={<Users2 size={20} />} label="Repeat Guests" value={stats.repeatGuestCount} tip={repeatTip(stats.repeatGuestCount, stats.guestList.length, prevStats?.repeatGuestCount)} onClick={() => goToTab('people')} delta={dlt(stats.repeatGuestCount, prevStats?.repeatGuestCount)} />
            </div>
            </div>

            <div className="flex flex-col gap-3">
              <SectionTitle help="areas" now={rightNow}>Average rating by area</SectionTitle>
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard icon={<Star size={18} />} label="Food Quality & Options" value={stats.avgFoodQuality || '—'} tip={areaTip('Food Quality & Options', stats.avgFoodQuality, starsOf('food'))} href={feedbackLink({ cat: 'food' })} />
                <StatCard icon={<Star size={18} />} label="Quality of Service" value={stats.avgService || '—'} tip={areaTip('Quality of Service', stats.avgService, starsOf('service'))} href={feedbackLink({ cat: 'service' })} />
                <StatCard icon={<Star size={18} />} label="General Ambiance" value={stats.avgGeneralAmbiance || '—'} tip={areaTip('General Ambiance', stats.avgGeneralAmbiance, starsOf('ambiance'))} href={feedbackLink({ cat: 'general' })} />
                <StatCard icon={<Star size={18} />} label="Hostess Reception" value={stats.avgHostess || '—'} tip={areaTip('Hostess Reception', stats.avgHostess, starsOf('hostess'))} href={feedbackLink({ cat: 'hostess' })} />
                <StatCard icon={<Star size={18} />} label="Beverage Quality" value={stats.avgBeverage || '—'} tip={areaTip('Beverage Quality', stats.avgBeverage, starsOf('beverage'))} href={feedbackLink({ cat: 'beverage' })} />
                <StatCard icon={<Star size={18} />} label="Wifi Connectivity" value={stats.avgWifi || '—'} tip={areaTip('Wifi Connectivity', stats.avgWifi, starsOf('wifi'))} href={feedbackLink({ cat: 'wifi' })} />
                <StatCard icon={<Star size={18} />} label="Menu Variety" value={stats.avgMenuVariety || '—'} tip={areaTip('Menu Variety', stats.avgMenuVariety, starsOf('menu'))} href={feedbackLink({ cat: 'menu' })} />
                <StatCard
                  icon={<Star size={18} />}
                  label="Ambiance & Cleanliness"
                  value={stats.avgAmbianceCleanliness || '—'}
                  tip={areaTip('Ambiance & Cleanliness', stats.avgAmbianceCleanliness, starsOf('cleanliness'))}
                  href={feedbackLink({ cat: 'ambiance' })}
                />
              </div>
            </div>


            {stats.lowestCategory && (
              <Hint
                tip={areaTip(stats.lowestCategory.label, stats.lowestCategory.value, starsOf(LOWEST_KEYS[stats.lowestCategory.label]))}
                className="bg-orange/10 border border-orange rounded-2xl p-4 flex items-center gap-3"
              >
                <AlertTriangle size={20} className="text-orange shrink-0" />
                <p className="font-body text-sm text-brown">
                  Your lowest-scoring area right now is{' '}
                  <span className="font-semibold">{stats.lowestCategory.label}</span> at{' '}
                  <span className="font-semibold">{stats.lowestCategory.value}/5</span>.
                </p>
              </Hint>
            )}

            {stats.comparisonLines.length > 0 && (
              <div className="bg-cream rounded-2xl p-4 shadow-sm flex flex-col gap-1.5">
                <SectionTitle help="splits" now={rightNow}>Guest and collection comparisons</SectionTitle>
                {stats.comparisonLines.map((l) => (
                  <Hint
                    key={l.key}
                    tip={splitTip({ label: l.aLabel, average: l.aAvg, n: l.aCount }, { label: l.bLabel, average: l.bAvg, n: l.bCount })}
                    className="font-body text-sm text-brown rounded-lg hover:bg-beige-light transition"
                  >
                    <span className="font-semibold">{l.aLabel}</span> average{' '}
                    <span className="font-semibold">{l.aAvg}</span> vs{' '}
                    <span className="font-semibold">{l.bAvg}</span> for {l.bLabel.toLowerCase()}{' '}
                    <span className="text-xs text-brown-light">({l.aCount} vs {l.bCount} responses)</span>
                  </Hint>
                ))}
                <button
                  type="button"
                  onClick={() => goToTab('compare')}
                  className="self-start text-xs font-body font-semibold text-orange underline"
                >
                  See full comparison
                </button>
              </div>
            )}

            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="stars" now={rightNow} className="mb-1">Spread of stars</SectionTitle>
              <StarSpread spread={stats.starSpread} hrefFor={(area) => feedbackLink({ cat: AREA_FILTERS[area] })} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-brown font-body mr-1">Compare branches and outlets on (up to {MAX_AREAS})</span>
              {RATED_AREAS.map((a) => {
                const on = compareAreas.includes(a.key)
                return (
                  <button
                    key={a.key}
                    onClick={() =>
                      setCompareAreas((cur) => toggleArea(cur, a.key))
                    }
                    aria-pressed={on}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-body border transition ${
                      on ? 'bg-white border-brown/40 text-brown font-semibold' : 'bg-cream border-beige text-brown-light hover:border-orange'
                    }`}
                  >
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: on ? seriesColor(compareAreas, a.key) : OFF }} />
                    {a.label}
                  </button>
                )
              })}
            </div>

            <div ref={branchComparisonRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="branches" now={rightNow} className="mb-4">Branch Comparison</SectionTitle>
              {branchComparisonFormatted && branchComparisonFormatted.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                <BarChart data={branchComparisonFormatted}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                  <XAxis dataKey="label" stroke="#5D4037" fontSize={12} />
                  <YAxis domain={[0, 5]} stroke="#5D4037" fontSize={12} />
                  <Tooltip {...chartTip<(typeof stats.branchComparison)[number]>((p) => placeTip(BRANCH_NAMES[p.branch] || p.branch, p.count, p, compareAreas))} />
                  <Legend wrapperStyle={{ fontFamily: 'var(--font-body)', fontSize: 12 }} />
                  {comparedAreas.map((a) => (
                    <Bar key={a.key} dataKey={a.key} name={a.label} fill={seriesColor(compareAreas, a.key)} radius={[6, 6, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
              ) : (
                <p className="text-brown-light text-sm font-body">No responses in this period.</p>
              )}
            </div>

            <div ref={outletComparisonRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="outlets" now={rightNow} className="mb-4">Outlet Comparison</SectionTitle>
              {outletComparisonFormatted && outletComparisonFormatted.length > 0 ? (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={outletComparisonFormatted}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                    <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                    <YAxis domain={[0, 5]} stroke="#5D4037" fontSize={12} />
                    <Tooltip {...chartTip<(typeof stats.outletComparison)[number]>((p) => placeTip(OUTLET_NAMES[p.outlet] || p.outlet, p.count, p, compareAreas))} />
                    <Legend wrapperStyle={{ fontFamily: 'var(--font-body)', fontSize: 12 }} />
                    {comparedAreas.map((a) => (
                      <Bar key={a.key} dataKey={a.key} name={a.label} fill={seriesColor(compareAreas, a.key)} radius={[6, 6, 0, 0]} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-brown-light text-sm font-body">No outlet data yet.</p>
              )}
            </div>

            <details className="bg-brown rounded-2xl p-5 md:p-6 shadow-sm text-cream">
              <summary className="cursor-pointer font-heading text-lg">All-Time Overall Experience <span className="text-xs font-body text-beige-light/80">(tap to open)</span></summary>
              <div className="mt-1">
              <SectionTitle help="allTime" titleClass="text-xs font-body text-beige-light/80">How this score is worked out</SectionTitle>
              <p className="text-xs text-beige-light/80 font-body mb-4">
                Combines all 7 rating categories, across every submission ever received. Not affected by the filters above.
              </p>
              <div className="flex items-end gap-3 mb-5">
                <span className="text-5xl font-heading">{stats.grandAverageOverall.avg || '-'}</span>
                <span className="text-sm text-beige-light/80 font-body mb-1">
                  / 5 - {stats.grandAverageOverall.count} reviews
                </span>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-beige-light/80 font-body mb-2">By Branch</p>
                  <div className="flex flex-col gap-1">
                    {stats.grandAverageByBranch.map((b) => (
                      <Hint
                        as="button"
                        key={b.branch}
                        tip={placeTip(BRANCH_NAMES[b.branch] || b.branch, b.count, b, [], 'Tap to filter the dashboard to this one.')}
                        onClick={() => setBranchFilter(b.branch as typeof branchFilter)}
                        className="flex justify-between w-full text-left text-sm font-body rounded px-1 -mx-1 hover:bg-cream/10 active:scale-[0.99] transition">
                        <span>{BRANCH_NAMES[b.branch] || b.branch}</span>
                        <span className="font-semibold">
                          {b.avg || '-'} <span className="text-xs font-normal text-beige-light/70">({b.count})</span>
                        </span>
                      </Hint>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-beige-light/80 font-body mb-2">By Outlet</p>
                  <div className="flex flex-col gap-1">
                    {stats.grandAverageByOutlet.length === 0 && (
                      <span className="text-sm font-body text-beige-light/70">No outlet data yet.</span>
                    )}
                    {stats.grandAverageByOutlet.map((o) => (
                      <Hint
                        as="button"
                        key={o.outlet}
                        tip={placeTip(OUTLET_NAMES[o.outlet] || o.outlet, o.count, o, [], 'Tap to filter the dashboard to this one.')}
                        onClick={() => setOutletFilter(o.outlet as typeof outletFilter)}
                        className="flex justify-between w-full text-left text-sm font-body rounded px-1 -mx-1 hover:bg-cream/10 active:scale-[0.99] transition">
                        <span>{OUTLET_NAMES[o.outlet] || o.outlet}</span>
                        <span className="font-semibold">
                          {o.avg || '-'} <span className="text-xs font-normal text-beige-light/70">({o.count})</span>
                        </span>
                      </Hint>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            </details>


              </>
            )}

            {(tab === 'trends' || printAll) && (
              <>
            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-brown font-body mr-1">Group by</span>
                {([['auto', 'Auto'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month']] as const).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setTrendGran(k)}
                    className={`rounded-full px-3 py-1 text-xs font-body border transition ${
                      trendGran === k ? 'bg-orange text-cream border-orange' : 'bg-cream text-brown border-beige hover:border-orange'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <span className="text-xs text-brown-light font-body">
                  Showing one point per {perWord}{trendGran === 'auto' ? ' (picked for you)' : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-brown font-body mr-1">Show (up to {MAX_AREAS})</span>
                {AREAS.map((a) => {
                  const on = trendAreas.includes(a.key)
                  return (
                    <button
                      key={a.key}
                      onClick={() =>
                        setTrendAreas((cur) => toggleArea(cur, a.key))
                      }
                      aria-pressed={on}
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-body border transition ${
                        on ? 'bg-white border-brown/40 text-brown font-semibold' : 'bg-cream border-beige text-brown-light hover:border-orange'
                      }`}
                    >
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: on ? seriesColor(trendAreas, a.key) : OFF }} />
                      {a.label}
                    </button>
                  )
                })}
              </div>
              {(hasPrevLine || hasPrevNps || !!prevCounts) && (
                <label className="flex items-center gap-2 text-xs text-brown-light font-body cursor-pointer">
                  <input type="checkbox" checked={showPrevLine} onChange={(e) => setShowPrevLine(e.target.checked)} />
                  Show the previous period (dashed line) on the rating, volume and NPS charts
                </label>
              )}
              {granularity === 'month' && prevStats && (
                <p className="text-xs text-brown-light font-body">Previous-period lines are not drawn for months, because months do not line up.</p>
              )}
            </div>

            <div ref={ratingTrendRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="ratingTrend" now={rightNow} className="mb-4">
                <TrendingUp size={18} /> Rating Trend
              </SectionTitle>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={trendWithPrev}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                  <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                  <YAxis domain={[0, 5]} stroke="#5D4037" fontSize={12} />
                  <Tooltip {...chartTip<(typeof trendWithPrev)[number]>((p) => ratingTrendTip(p, trendAreas))} />
                  {shownAreas.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
                  {shownAreas.map((a) => (
                    <Line
                      key={a.key}
                      type="monotone"
                      dataKey={a.key}
                      name={a.label}
                      stroke={seriesColor(trendAreas, a.key)}
                      strokeWidth={a.key === 'overall' ? 3 : 2}
                      dot={{ fill: seriesColor(trendAreas, a.key), r: 3 }}
                      connectNulls
                    />
                  ))}
                  {hasPrevLine && showPrevLine && (
                    <Line
                      type="monotone"
                      dataKey="previous"
                      name="Previous period (overall)"
                      stroke={PREVIOUS}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div ref={feedbackVolumeRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="volume" now={rightNow} className="mb-4">
                <Activity size={18} /> Feedback Volume <span className="text-xs font-body text-brown-light">per {perWord}</span>
              </SectionTitle>
              {prevStats && (
                <p className="text-xs text-brown-light font-body -mt-3 mb-4">
                  {stats.totalCount} responses. Previous period: {prevStats.totalCount}
                  {stats.totalCount === prevStats.totalCount
                    ? ' (no change)'
                    : ` (${stats.totalCount > prevStats.totalCount ? '▲' : '▼'} ${Math.abs(stats.totalCount - prevStats.totalCount)})`}
                </p>
              )}
              <ResponsiveContainer width="100%" height={200}>
                <ComposedChart data={volumeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                  <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#5D4037" fontSize={12} />
                  <Tooltip {...chartTip<(typeof volumeData)[number]>(volumeTip)} />
                  <Bar dataKey="count" name="Responses" fill="#D68A52" radius={[6, 6, 0, 0]} />
                  {!!prevCounts && showPrevLine && (
                    <Line
                      type="monotone"
                      dataKey="previousCount"
                      name="Previous period"
                      stroke={PREVIOUS}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div ref={npsTrendRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="npsTrend" now={rightNow} className="mb-1">
                <ThumbsUp size={18} /> NPS Trend
              </SectionTitle>
              <p className="text-xs text-brown-light font-body mb-4">
                {stats.nps.score != null
                  ? `Currently ${npsLabel(stats.nps.score).toLowerCase()} (${stats.nps.score})`
                  : 'Not enough NPS responses yet'}
                {npsChange != null &&
                  `. Previous period: ${prevScore} (${npsChange === 0 ? 'no change' : `${npsChange > 0 ? '▲' : '▼'} ${Math.abs(npsChange)}`})`}
              </p>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={npsTrendFormatted}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                  <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                  <YAxis domain={[-100, 100]} stroke="#5D4037" fontSize={12} />
                  <Tooltip {...chartTip<(typeof npsTrendFormatted)[number]>(npsTrendTip)} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="NPS"
                    stroke="#3E2723"
                    strokeWidth={3}
                    dot={{ fill: '#3E2723', r: 3 }}
                    connectNulls
                  />
                  {hasPrevNps && showPrevLine && (
                    <Line
                      type="monotone"
                      dataKey="previous"
                      name="Previous period"
                      stroke={PREVIOUS}
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div ref={driversRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="drivers" now={rightNow} className="mb-1">
                <ThumbsUp size={18} /> What Drives NPS
              </SectionTitle>
              {!stats.npsDrivers.drivers ? (
                <p className="text-brown-light text-sm font-body">
                  Needs at least {DRIVER_MIN_PAIRS} responses with both ratings and a recommend score in this period
                  {stats.npsDrivers.paired < DRIVER_MIN_PAIRS && ` (${DRIVER_MIN_PAIRS - stats.npsDrivers.paired} more to go)`}. Try a longer date range.
                </p>
              ) : (
                <>
                  <p className="text-sm text-brown-light font-body mb-3">{driverSummary(stats.npsDrivers.drivers)}</p>
                  <div className="flex flex-col divide-y divide-beige">
                    {stats.npsDrivers.drivers.map((d) => {
                      const maxR = Math.max(...stats.npsDrivers.drivers!.map((x) => x.r), 0.01)
                      const content = (
                        <>
                          <span className="w-24 shrink-0 text-sm font-body text-brown">{d.label}</span>
                          <span className="flex-1 h-3 rounded-full bg-beige-light overflow-hidden">
                            <span className="block h-full bg-orange" style={{ width: `${Math.max(0, (d.r / maxR) * 100)}%` }} />
                          </span>
                          <span className="w-12 shrink-0 text-right text-sm font-body font-semibold text-brown">{d.avg}★</span>
                          <span className="w-28 shrink-0">
                            <span
                              className="inline-block rounded-full px-2.5 py-0.5 text-xs font-body font-semibold"
                              style={
                                d.tag === 'fix' ? { background: LOW, color: '#FFFDF9' } : d.tag === 'strength' ? { background: GOOD, color: '#FFFDF9' } : { background: MID, color: '#3E2723' }
                              }
                            >
                              {d.tag === 'fix' ? 'Fix first' : d.tag === 'strength' ? 'Strength' : 'Lower priority'}
                            </span>
                          </span>
                        </>
                      )
                      return (
                        <Hint key={d.key} tip={driverTip(d)} as="a" href={feedbackLink({ cat: AREA_FILTERS[d.key] })} className="flex items-center gap-3 py-2.5 hover:bg-beige-light transition">
                          {content}
                        </Hint>
                      )
                    })}
                  </div>
                  <p className="text-xs text-brown-light font-body mt-3">
                    Longer bar = guests&apos; rating for that area moves more closely with whether they&apos;d recommend you
                    (based on {stats.npsDrivers.paired} responses). It shows a link, not proof of cause.
                  </p>
                </>
              )}
            </div>

            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="busy" now={rightNow} className="mb-1">
                <Activity size={18} /> Busy times
              </SectionTitle>
              {stats.totalCount === 0 ? (
                <p className="text-brown-light text-sm font-body">No responses in this period.</p>
              ) : (
                <>
                  <p className="text-xs text-brown-light font-body mb-4">
                    {busiestDay && `Most responses on ${busiestDay.label} (${busiestDay.count}).`}
                    {busiestHour && ` Busiest hour: ${busiestHour.label} (${busiestHour.count}).`}
                    {bestDay && ` Best rated day: ${bestDay.label} (${bestDay.avg}).`}
                    {` The rating line only appears where there are at least ${MIN_FOR_AVERAGE} responses.`}
                  </p>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <p className="text-sm font-semibold text-brown font-body mb-2">By day of the week</p>
                      <ResponsiveContainer width="100%" height={220}>
                        <ComposedChart data={weekdayData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                          <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                          <YAxis yAxisId="n" allowDecimals={false} stroke="#5D4037" fontSize={12} />
                          <YAxis yAxisId="r" orientation="right" domain={[0, 5]} stroke="#BF6B34" fontSize={12} />
                          <Tooltip {...chartTip<(typeof weekdayData)[number]>((p) => busyTip(p.label, p.count, stats.totalCount, p.avgOverall))} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar yAxisId="n" dataKey="count" name="Responses" fill="#D68A52" radius={[6, 6, 0, 0]} />
                          <Line yAxisId="r" type="monotone" dataKey="avg" name="Avg rating" stroke="#3E2723" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-brown font-body mb-2">By hour of the day</p>
                      <ResponsiveContainer width="100%" height={220}>
                        <ComposedChart data={hourData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                          <XAxis dataKey="label" stroke="#5D4037" fontSize={11} />
                          <YAxis yAxisId="n" allowDecimals={false} stroke="#5D4037" fontSize={12} />
                          <YAxis yAxisId="r" orientation="right" domain={[0, 5]} stroke="#BF6B34" fontSize={12} />
                          <Tooltip {...chartTip<(typeof hourData)[number]>((p) => busyTip(`${p.label} to ${p.label.slice(0, 2)}:59`, p.count, stats.totalCount, p.avgOverall))} />
                          <Legend wrapperStyle={{ fontSize: 12 }} />
                          <Bar yAxisId="n" dataKey="count" name="Responses" fill="#D68A52" radius={[6, 6, 0, 0]} />
                          <Line yAxisId="r" type="monotone" dataKey="avg" name="Avg rating" stroke="#3E2723" strokeWidth={2} dot={{ r: 3 }} connectNulls />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div ref={npsBreakdownRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
                <SectionTitle help="npsBreakdown" now={rightNow} className="mb-4">
                  <ThumbsUp size={18} /> NPS Breakdown
                </SectionTitle>
                {stats.nps.responses === 0 ? (
                  <p className="text-brown-light text-sm font-body">No NPS responses yet.</p>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="w-32 h-32 shrink-0 relative">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Tooltip
                            {...chartTip<{ name: string; value: number }>((p) => npsGroupTip(p.name, p.value, stats.nps.responses))}
                            allowEscapeViewBox={{ x: true, y: true }}
                          />
                          <Pie
                            data={[
                              { name: 'Promoters', value: stats.nps.promoters },
                              { name: 'Passives', value: stats.nps.passives },
                              { name: 'Detractors', value: stats.nps.detractors },
                            ]}
                            dataKey="value"
                            innerRadius={38}
                            outerRadius={58}
                            startAngle={90}
                            endAngle={-270}
                          >
                            <Cell fill={GOOD} />
                            <Cell fill={MID} />
                            <Cell fill={LOW} />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-2xl font-heading text-brown">{stats.nps.score ?? '—'}</span>
                        <span className="text-[10px] text-brown-light font-body">{npsLabel(stats.nps.score)}</span>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 flex-1 w-full">
                      <Hint tip={npsGroupTip('Promoters', stats.nps.promoters, stats.nps.responses)} className="flex justify-between text-sm font-body">
                        <span className="text-brown flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: GOOD }} />
                          Promoters (9–10)
                        </span>
                        <span className="text-brown-light">{stats.nps.promoters}</span>
                      </Hint>
                      <Hint tip={npsGroupTip('Passives', stats.nps.passives, stats.nps.responses)} className="flex justify-between text-sm font-body">
                        <span className="text-brown flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: MID }} />
                          Passives (7–8)
                        </span>
                        <span className="text-brown-light">{stats.nps.passives}</span>
                      </Hint>
                      <Hint tip={npsGroupTip('Detractors', stats.nps.detractors, stats.nps.responses)} className="flex justify-between text-sm font-body">
                        <span className="text-brown flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: LOW }} />
                          Detractors (0–6)
                        </span>
                        <span className="text-brown-light">{stats.nps.detractors}</span>
                      </Hint>
                    </div>
                  </div>
                )}
              </div>

              <div ref={howHeardRef} className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
                <SectionTitle help="howHeard" now={rightNow} className="mb-4">
                  <Compass size={18} /> How Guests Hear About Us
                </SectionTitle>
                {stats.howHeard.length === 0 ? (
                  <p className="text-brown-light text-sm font-body">No data yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={stats.howHeard} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                      <XAxis type="number" stroke="#5D4037" fontSize={12} allowDecimals={false} />
                      <YAxis type="category" dataKey="label" stroke="#5D4037" fontSize={12} width={90} />
                      <Tooltip {...chartTip<{ label: string; count: number }>((p) => shareTip(p.label, 'Guests', p.count, howHeardTotal, 'Of the guests who answered this question.'))} />
                      <Bar dataKey="count" fill="#BF6B34" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

              </>
            )}

            {(tab === 'people' || printAll) && (
              <>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
                <SectionTitle help="leaderboard" now={rightNow} className="mb-4">
                  <Award size={18} /> Staff Leaderboard
                </SectionTitle>
                {stats.staffLeaderboard.length === 0 ? (
                  <p className="text-brown-light text-sm font-body">No &quot;who served you&quot; data yet.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {stats.staffLeaderboard.map((s, i) => (
                      <Hint key={s.name} tip={staffTip(s, i + 1)} className="border-b border-beige pb-2 last:border-0 rounded-lg hover:bg-beige-light transition">
                        {!s.ranked && (i === 0 || stats.staffLeaderboard[i - 1].ranked) && (
                          <p className="text-xs font-semibold text-brown-light font-body mb-1.5">
                            Too few ratings to rank (under {MIN_RATINGS_TO_RANK})
                          </p>
                        )}
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-heading text-orange w-5">{s.ranked ? `#${i + 1}` : '–'}</span>
                            <a href={`/dashboard/feedback?staff=${encodeURIComponent(s.name)}`} className="font-body text-sm text-brown underline decoration-dotted hover:text-orange transition">{s.name}</a>
                          </div>
                          <div className="text-right">
                            <span className="font-body font-semibold text-brown text-sm">{s.avgOverall}★</span>
                            <span className="text-xs text-brown-light font-body ml-1">({s.count})</span>
                          </div>
                        </div>
                        <p className="text-[11px] text-brown-light font-body ml-7 mt-0.5">
                          Food {s.avgFood || '—'} · Service {s.avgService || '—'} · Ambiance {s.avgAmbiance || '—'}
                          {s.avgHostess ? ` · Hostess ${s.avgHostess}` : ''}
                        </p>
                      </Hint>
                    ))}
                    <p className="text-[11px] text-brown-light font-body">
                      When a guest names several staff, each person is credited with that full response on their own.
                    </p>
                  </div>
                )}
              </div>

              <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
                <SectionTitle help="collection" now={rightNow} className="mb-4">Data Collection Volume</SectionTitle>
                {stats.collectionVolume.length === 0 ? (
                  <p className="text-brown-light text-sm font-body">No data yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(160, stats.collectionVolume.length * 32)}>
                    <BarChart data={stats.collectionVolume} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#F3E5D3" />
                      <XAxis type="number" stroke="#5D4037" fontSize={12} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" stroke="#5D4037" fontSize={11} width={100} />
                      <Tooltip {...chartTip<{ name: string; count: number }>((p) => shareTip(p.name, 'Collected', p.count, collectedTotal, 'Their share of everything collected in this period.'))} />
                      <Bar dataKey="count" fill="#D68A52" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

              </>
            )}

            {(tab === 'groups' || printAll) && (
              <>
            {(stats.groupSummary || []).length > 0 && (
              <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
                <SectionTitle help="groups" now={rightNow} className="mb-4">Group Summary</SectionTitle>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm font-body text-brown">
                    <thead>
                      <tr className="text-left text-xs text-brown-light">
                        <th className="py-2">Group</th><th className="py-2">Responses</th>
                        <th className="py-2">Avg Rating</th><th className="py-2">NPS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.groupSummary.map((g) => (
                        <Hint as="tr" key={g.name} tip={groupTip(g)} className="border-t border-beige hover:bg-beige-light transition">
                          <td className="py-2 font-semibold">
                            <a href={feedbackLink({ group: g.name })} className="underline decoration-dotted hover:text-orange transition">{g.name}</a>
                          </td>
                          <td className="py-2">{g.responses}</td>
                          <td className="py-2">{g.avgOverall}★</td>
                          <td className="py-2">{g.nps ?? "-"}</td>
                        </Hint>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

              {(stats.groupSummary || []).length === 0 && (
                <p className="text-brown-light font-body text-sm">No group feedback for these filters.</p>
              )}
              </>
            )}

            {(tab === 'comments' || printAll) && (
              <>
            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="themes" now={rightNow} className="mb-1">Comment Themes</SectionTitle>
              <CommentThemes result={stats.commentThemes} previous={prevStats?.commentThemes} />
            </div>

            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm border-2 border-green-600/40">
              <SectionTitle help="best" now={rightNow} className="mb-4">
                <Sparkles size={18} className="text-green-600" /> Best Feedback
              </SectionTitle>
              {stats.bestFeedback.length === 0 ? (
                <p className="text-brown-light text-sm font-body">No standout 4-5 star reviews yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {stats.bestFeedback.map((n) => {
                    const optionalRatings: { label: string; value: number | null }[] = [
                      { label: 'Hostess', value: n.hostessRating },
                      { label: 'Beverage', value: n.waitTimeRating },
                      { label: 'Wifi', value: n.wifiRating ?? null },
                      { label: 'Menu Variety', value: n.valueRating },
                      { label: 'Ambiance & Cleanliness', value: n.cleanlinessRating },
                    ].filter((r) => r.value != null)
                    return (
                      <div key={n.id} className="border border-green-600/40 bg-green-50 rounded-xl p-3">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-semibold text-green-700 font-body">
                            {BRANCH_NAMES[n.branch] || n.branch}
                            {n.outlet ? ` · ${OUTLET_NAMES[n.outlet] || n.outlet}` : ''}
                            {n.groupName ? ` · ${n.groupName}` : ''}
                          </span>
                          <span className="text-xs text-brown-light font-body">
                            {fmtDate(n.createdAt, { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <Hint
                          tip={bestTip([n.foodRating, n.serviceRating, n.ambianceRating, n.hostessRating, n.cleanlinessRating, n.valueRating, n.waitTimeRating])}
                          className="flex flex-wrap gap-3 text-xs text-green-700 font-body mb-1"
                        >
                          <span>Food {n.foodRating}★</span>
                          <span>Service {n.serviceRating}★</span>
                          <span>Ambiance {n.ambianceRating}★</span>
                          {n.npsScore != null && <span>NPS {n.npsScore}</span>}
                        </Hint>
                        {optionalRatings.length > 0 && (
                          <div className="flex flex-wrap gap-3 text-xs text-green-700 font-body mb-1">
                            {optionalRatings.map((r) => (
                              <span key={r.label}>{r.label} {r.value}★</span>
                            ))}
                          </div>
                        )}
                        {n.comment && <p className="text-brown font-body text-sm mb-1">{n.comment}</p>}
                        <div className="flex flex-wrap gap-3 text-xs text-brown-light font-body">
                          {n.servedBy && <span>Served by {n.servedBy}</span>}
                          {n.guestName && <span>— {n.guestName}</span>}
                          {n.guestPhone && <span>{n.guestPhone}</span>}
                        </div>
                      </div>
                   )
                  })}
                </div>
              )}
            </div>

            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm border-2 border-orange/40">
              <SectionTitle help="attention" now={rightNow} className="mb-4">
                <AlertTriangle size={18} className="text-orange" /> Needs Attention
              </SectionTitle>
              {stats.needsAttention.length === 0 ? (
                <p className="text-brown-light text-sm font-body">Nothing flagged - great work!</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {stats.needsAttention.map((n) => {
                    const optionalRatings: { label: string; value: number | null }[] = [
                      { label: 'Hostess', value: n.hostessRating },
                      { label: 'Beverage', value: n.waitTimeRating },
                      { label: 'Wifi', value: n.wifiRating ?? null },
                      { label: 'Menu Variety', value: n.valueRating },
                      { label: 'Ambiance & Cleanliness', value: n.cleanlinessRating },
                    ].filter((r) => r.value != null)
                    return (
                      <div key={n.id} className="border border-orange/40 bg-orange/5 rounded-xl p-3">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-semibold text-orange font-body">
                            {BRANCH_NAMES[n.branch] || n.branch}
                            {n.outlet ? ` · ${OUTLET_NAMES[n.outlet] || n.outlet}` : ''}
                            {n.groupName ? ` · ${n.groupName}` : ''}
                          </span>
                          <span className="text-xs text-brown-light font-body">
                            {fmtDate(n.createdAt, { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        <Hint tip={attentionTip(n.reasons)} className="flex flex-wrap gap-3 text-xs text-brown-light font-body mb-1">
                          <span className={n.foodRating <= 2 ? 'text-red-700 font-semibold' : ''}>
                            Food {n.foodRating}★
                          </span>
                          <span className={n.serviceRating <= 2 ? 'text-red-700 font-semibold' : ''}>
                            Service {n.serviceRating}★
                          </span>
                          <span className={n.ambianceRating <= 2 ? 'text-red-700 font-semibold' : ''}>
                            Ambiance {n.ambianceRating}★
                          </span>
                          {n.npsScore != null && (
                            <span className={n.npsScore <= 6 ? 'text-red-700 font-semibold' : ''}>NPS {n.npsScore}</span>
                          )}
                        </Hint>
                        {optionalRatings.length > 0 && (
                          <div className="flex flex-wrap gap-3 text-xs text-brown-light font-body mb-1">
                            {optionalRatings.map((r) => (
                              <span
                                key={r.label}
                                className={(r.value as number) <= 2 ? 'text-red-700 font-semibold' : ''}
                              >
                                {r.label} {r.value}★
                              </span>
                            ))}
                          </div>
                        )}
                        {n.comment && <p className="text-brown font-body text-sm mb-1">{n.comment}</p>}
                        <div className="flex flex-wrap gap-3 text-xs text-brown-light font-body">
                          {n.servedBy && <span>Served by {n.servedBy}</span>}
                          {n.guestName && <span>— {n.guestName}</span>}
                          {n.guestPhone && <span>{n.guestPhone}</span>}
                        </div>
                        <ResolveButton id={n.id} onDone={loadStats} />
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {(stats.resolvedAttention || []).length > 0 && (
              <ResolvedList
                items={stats.resolvedAttention}
                branchNames={BRANCH_NAMES}
                outletNames={OUTLET_NAMES}
                onDone={loadStats}
              />
            )}

            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <SectionTitle help="comments" now={rightNow} className="mb-4">Recent Comments</SectionTitle>
              {stats.recentComments.length === 0 ? (
                <p className="text-brown-light text-sm font-body">No comments yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {stats.recentComments.map((c) => (
                    <div key={c.id} className="border border-beige rounded-xl p-3">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-semibold text-orange font-body">
                          {BRANCH_NAMES[c.branch] || c.branch}
                          {c.outlet ? ` · ${OUTLET_NAMES[c.outlet] || c.outlet}` : ''}
                        </span>
                        <span className="text-xs text-brown-light font-body">
                          {fmtDate(c.createdAt, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      <p className="text-brown font-body text-sm mb-1">{c.comment}</p>
                      <div className="flex gap-3 text-xs text-brown-light font-body">
                        <span>Food {c.foodRating}★</span>
                        <span>Service {c.serviceRating}★</span>
                        <span>Ambiance {c.ambianceRating}★</span>
                        {c.servedBy && <span>Served by {c.servedBy}</span>}
                        {c.guestName && <span>— {c.guestName}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

              </>
            )}

            {(tab === 'people' || printAll) && (
              <>
            <div className="bg-cream rounded-2xl p-4 md:p-6 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <SectionTitle help="contacts" now={rightNow}>Guest Contact List</SectionTitle>
                <button
                  onClick={() => downloadCSV(stats.guestList)}
                  disabled={stats.guestList.length === 0}
                  className="flex items-center gap-1 text-xs bg-orange text-cream px-3 py-1.5 rounded-full font-body font-semibold hover:bg-orange-light transition disabled:opacity-40"
                >
                  <Download size={14} /> Download CSV
                </button>
              </div>
              <p className="text-xs text-brown-light font-body mb-3">
                Contains guest names and phone/email left voluntarily - handle with care.
              </p>
              {stats.guestList.length === 0 ? (
                <p className="text-brown-light text-sm font-body">No guest contacts collected yet.</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                  {stats.guestList.map((g, i) => (
                    <div key={i} className="flex justify-between items-center border-b border-beige pb-2 last:border-0 text-sm font-body">
                      <div>
                        <span className="text-brown">{g.name || 'Anonymous'}</span>
                        {g.isRepeat && (
                          <Hint as="span" tip={visitsTip(g.visits)} className="ml-2 text-[10px] bg-orange text-cream px-2 py-0.5 rounded-full">Repeat</Hint>
                        )}
                        <p className="text-xs text-brown-light">{g.phone}</p>
                      </div>
                      <span className="text-xs text-brown-light">
                        {fmtDate(g.createdAt, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
