// The downloadable report: results as charts drawn into the PDF, each with one line saying what
// it shows. All text goes through pdfSafe, because the PDF font cannot draw stars or emoji.
import type { jsPDF } from 'jspdf'
import type { UserOptions } from 'jspdf-autotable'
import { MIN_RATINGS_TO_RANK, RATED_AREAS, mostLowRatings } from '@/lib/areaStats'
import { driverSummary, type Drivers } from '@/lib/drivers'
import { GOOD, LOW, MID, PREVIOUS, STAR_COLORS } from '@/lib/palette'
import { pdfSafe } from '@/lib/pdfText'
import { themeReport } from '@/lib/themes'
import { change, npsMeaning } from '@/lib/tips'
import { fmtDate } from '@/lib/time'
import { npsPoints, previousCounts, previousNps, previousOverall, ratingPoints, type Granularity, type NpsDay, type RatedArea, type TrendDay } from '@/lib/trend'

type Averages = Record<RatedArea, number | null>

type Listed = {
  branch: string
  outlet: string | null
  createdAt: string
  comment: string | null
}

export type ReportStats = {
  totalCount: number
  avgOverall: number
  nps: { score: number | null; promoters: number; passives: number; detractors: number; responses: number }
  csat: { percent: number | null; satisfiedCount: number; totalRatings: number }
  repeatGuestCount: number
  needsAttentionCount: number
  lowestCategory: { label: string; value: number } | null
  starSpread: { key: RatedArea; label: string; stars: number[] }[]
  trend: TrendDay[]
  npsTrend: NpsDay[]
  npsDrivers: Drivers
  howHeard: { label: string; count: number }[]
  byWeekday: { label: string; count: number }[]
  byHour: { hour: number; count: number }[]
  branchComparison: ({ branch: string; count: number } & Averages)[]
  outletComparison: ({ outlet: string; count: number } & Averages)[]
  grandAverageOverall: { avg: number; count: number }
  staffLeaderboard: { name: string; ranked: boolean; count: number; avgOverall: number; avgFood: number; avgService: number; avgAmbiance: number }[]
  collectionVolume: { name: string; count: number }[]
  groupSummary: { name: string; responses: number; avgOverall: number; nps: number | null }[]
  commentThemes: { withComments: number; matched: number; themes: { key: string; label: string; mentions: number; unhappy: number }[] }
  needsAttention: (Listed & { reasons: string[] })[]
  bestFeedback: Listed[]
}

export type ReportInput = {
  stats: ReportStats
  previous?: ReportStats | null
  granularity: Granularity
  scope: string // "All Branches · All Outlets"
  period: string // "1 Dec 2026 to 7 Dec 2026"
  generated: string
  logo?: string | null
}

type AutoTable = (doc: jsPDF, options: UserOptions) => void

const BROWN = '#3E2723'
const BROWN_LIGHT = '#5D4037'
const ORANGE = '#BF6B34'
const GREY = '#8A7266'
const LINE = '#EFE3D5'
const TINT = '#FAF5EE'

const BRANCHES: Record<string, string> = { cottages: 'Cottages', tuuti: 'Tuuti' }
const OUTLETS: Record<string, string> = {
  ekwena_restaurant: 'Ekwena Restaurant',
  duma_bar: 'Duma Bar',
  eswara_conference_hall: 'Eswara Conference Hall',
  ekwena_gardens: 'Ekwena Gardens',
}

const AREA_NAMES: Record<RatedArea, string> = {
  food: 'Food',
  service: 'Service',
  ambiance: 'General Ambiance',
  hostess: 'Hostess',
  beverage: 'Beverage',
  menu: 'Menu Variety',
  cleanliness: 'Cleanliness',
  wifi: 'Wifi',
}

const NAMED = 8 // staff, collectors and groups listed before "and N more"
const ATTENTION_SHOWN = 6
const PRAISE_SHOWN = 4

const round1 = (n: number) => Math.round(n * 10) / 10
const percent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

// A shade between white-ish and brown for a rating from 1 to 5.
function heat(value: number): { fill: [number, number, number]; text: string } {
  const t = Math.max(0, Math.min(1, (value - 2.5) / 2.5))
  const from = [250, 245, 238]
  const to = [109, 76, 65]
  const fill = from.map((c, i) => Math.round(c + (to[i] - c) * t)) as [number, number, number]
  return { fill, text: t > 0.55 ? '#FFFFFF' : BROWN }
}

export function buildReport(doc: jsPDF, autoTable: AutoTable, input: ReportInput) {
  const { stats, previous, granularity } = input
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const M = 42
  const W = pageW - M * 2
  const BOTTOM = pageH - 46
  let y = M

  // ---------- drawing helpers ----------
  function text(value: string, x: number, at: number, o: { size?: number; color?: string; bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right' } = {}) {
    doc.setFont('helvetica', o.bold ? 'bold' : o.italic ? 'italic' : 'normal')
    doc.setFontSize(o.size ?? 9)
    doc.setTextColor(o.color ?? BROWN_LIGHT)
    doc.text(pdfSafe(value), x, at, { align: o.align ?? 'left' })
  }
  function wrap(value: string, width: number, size: number): string[] {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(size)
    return doc.splitTextToSize(pdfSafe(value), width)
  }
  function box(x: number, at: number, w: number, h: number, color: string, r = 0) {
    if (w <= 0 || h <= 0) return
    doc.setFillColor(color)
    if (r) doc.roundedRect(x, at, w, h, Math.min(r, w / 2), Math.min(r, h / 2), 'F')
    else doc.rect(x, at, w, h, 'F')
  }
  function rule(x1: number, y1: number, x2: number, y2: number, color = LINE, width = 0.6) {
    doc.setDrawColor(color)
    doc.setLineWidth(width)
    doc.line(x1, y1, x2, y2)
  }
  function newPage() {
    doc.addPage()
    y = M + 8
  }
  function room(height: number) {
    if (y + height > BOTTOM) newPage()
  }

  // A heading and one line of explanation, kept on the same page as what follows.
  function section(title: string, note: string, height: number) {
    const lines = note ? wrap(note, W, 9) : []
    room(40 + lines.length * 12 + height)
    if (y > M + 8) y += 14
    box(M, y - 9, 3, 12, ORANGE)
    text(title, M + 10, y, { size: 12.5, bold: true, color: BROWN })
    y += 15
    for (const line of lines) {
      text(line, M, y, { color: GREY })
      y += 12
    }
    y += 8
  }

  function legend(items: [string, string][]) {
    let x = M
    for (const [label, color] of items) {
      box(x, y - 6, 7, 7, color, 1.5)
      text(label, x + 11, y, { size: 8, color: GREY })
      doc.setFontSize(8)
      x += 11 + doc.getTextWidth(label) + 16
    }
    y += 14
  }

  // One horizontal bar per row.
  function bars(rows: { label: string; value: number; text: string; color?: string }[], max: number, labelW = 120) {
    const trackW = W - labelW - 62
    for (const r of rows) {
      room(18)
      text(shorten(r.label, 30), M, y + 8)
      box(M + labelW, y + 1, trackW, 9, TINT, 4.5)
      box(M + labelW, y + 1, max ? (r.value / max) * trackW : 0, 9, r.color ?? ORANGE, 4.5)
      text(r.text, M + W, y + 8, { align: 'right', bold: true, color: BROWN })
      y += 18
    }
    y += 10
  }

  // One bar per row cut into parts, with the share written inside the wider parts.
  function stacked(rows: { label: string; parts: number[]; text?: string }[], colors: { bar: string; text: string }[], max?: number) {
    const labelW = 90
    const trackW = W - labelW - (max ? 62 : 0)
    for (const r of rows) {
      room(19)
      const total = r.parts.reduce((a, b) => a + b, 0)
      text(r.label, M, y + 9)
      let x = M + labelW
      r.parts.forEach((n, i) => {
        const w = total ? (n / (max ?? total)) * trackW : 0
        box(x, y, w, 13, colors[i].bar)
        const share = percent(n, total)
        if (!max && w > 22) text(`${share}%`, x + w / 2, y + 9, { size: 7.5, align: 'center', bold: true, color: colors[i].text })
        x += w
      })
      if (r.text) text(r.text, M + W, y + 9, { align: 'right', size: 8, color: GREY })
      y += 19
    }
    y += 4
  }

  // A line or column chart over time. `dashed` is the previous period, matched by position.
  function chart(o: {
    labels: string[]
    values: (number | null)[]
    dashed?: (number | null)[] | null
    min: number
    max: number
    ticks: number[]
    columns?: boolean
    height: number
  }) {
    const left = M + 24
    const w = W - 24
    const h = o.height
    const top = y
    const n = o.values.length
    const at = (v: number) => top + h - ((v - o.min) / (o.max - o.min || 1)) * h
    const x = (i: number) => left + (w / n) * (i + 0.5)

    for (const t of o.ticks) {
      rule(left, at(t), left + w, at(t))
      text(String(t), left - 6, at(t) + 2.5, { size: 7.5, color: GREY, align: 'right' })
    }
    function path(values: (number | null)[], color: string, width: number, dots: boolean) {
      let last: [number, number] | null = null
      values.forEach((v, i) => {
        if (v == null || i >= n) return
        const point: [number, number] = [x(i), at(v)]
        if (last) rule(last[0], last[1], point[0], point[1], color, width)
        last = point
        if (dots) {
          doc.setFillColor(color)
          doc.circle(point[0], point[1], 2, 'F')
        }
      })
    }
    if (o.columns) {
      const barW = Math.min(26, (w / n) * 0.62)
      o.values.forEach((v, i) => {
        if (!v) return
        box(x(i) - barW / 2, at(v), barW, top + h - at(v), '#D68A52', 2)
        if (n <= 16) {
          const inside = top + h - at(v) > 14
          text(String(v), x(i), inside ? at(v) + 10 : at(v) - 3, { size: 7.5, align: 'center', bold: true, color: BROWN })
        }
      })
    }
    if (o.dashed) {
      doc.setLineDashPattern([3, 3], 0)
      path(o.dashed, PREVIOUS, 1.2, false)
      doc.setLineDashPattern([], 0)
    }
    if (!o.columns) path(o.values, BROWN, 1.8, n <= 45)

    const every = Math.max(1, Math.ceil(n / (o.labels.some((l) => l.length > 9) ? 5 : 9)))
    o.labels.forEach((label, i) => {
      if (i % every === 0) text(label, x(i), top + h + 12, { size: 7.5, color: GREY, align: 'center' })
    })
    y = top + h + 26
  }

  function table(head: string[], body: (string | number)[][], extra: Partial<UserOptions> = {}) {
    autoTable(doc, {
      startY: y - 4,
      head: [head],
      body: body.map((row) => row.map((cell) => (typeof cell === 'string' ? pdfSafe(cell) : cell))),
      margin: { left: M, right: M, bottom: 46 },
      theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.5, textColor: BROWN, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 }, lineColor: LINE, lineWidth: { bottom: 0.6 } },
      headStyles: { fontStyle: 'bold', textColor: GREY, fillColor: TINT },
      ...extra,
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24
  }

  // ---------- page 1: header, headline numbers, areas ----------
  box(0, 0, pageW, 7, ORANGE)
  if (input.logo) doc.addImage(input.logo, 'PNG', M, 26, 96, 48)
  text('Guest Feedback Report', pageW - M, 44, { size: 20, bold: true, color: BROWN, align: 'right' })
  text(input.scope, pageW - M, 61, { size: 10, align: 'right' })
  text(input.period, pageW - M, 75, { size: 9, color: GREY, align: 'right' })
  rule(M, 90, pageW - M, 90)
  y = 106

  const moved = (now: number | null | undefined, before: number | null | undefined, unit = '') => {
    if (!previous || now == null || before == null) return { text: '', color: GREY }
    const d = round1(now - before)
    if (d === 0) return { text: 'no change', color: GREY }
    return { text: `${d > 0 ? 'up' : 'down'} ${Math.abs(d)}${unit}`, color: d > 0 ? '#2F6B3A' : LOW }
  }
  const tiles = [
    { label: 'Responses', value: String(stats.totalCount), moved: moved(stats.totalCount, previous?.totalCount) },
    { label: 'Overall rating', value: stats.avgOverall ? `${stats.avgOverall} / 5` : '-', moved: moved(stats.avgOverall || null, previous?.avgOverall || null) },
    { label: 'Net Promoter Score', value: String(stats.nps.score ?? '-'), moved: moved(stats.nps.score, previous?.nps.score) },
    { label: 'Satisfied (4-5)', value: stats.csat.percent != null ? `${stats.csat.percent}%` : '-', moved: moved(stats.csat.percent, previous?.csat.percent, ' pts') },
    { label: 'Need attention', value: String(stats.needsAttentionCount), moved: { text: 'still open', color: GREY } },
  ]
  const gap = 8
  const tileW = (W - gap * 4) / 5
  tiles.forEach((t, i) => {
    const x = M + i * (tileW + gap)
    box(x, y, tileW, 62, TINT, 7)
    text(t.value, x + tileW / 2, y + 26, { size: 17, bold: true, color: BROWN, align: 'center' })
    text(t.label, x + tileW / 2, y + 40, { size: 7.5, color: GREY, align: 'center' })
    text(t.moved.text, x + tileW / 2, y + 53, { size: 7.5, color: t.moved.color, align: 'center', bold: true })
  })
  y += 76
  if (previous) {
    text('"Up" and "down" compare with the period of the same length just before.', M, y, { size: 7.5, color: GREY })
  }
  y += 24

  if (stats.totalCount === 0) {
    text('No feedback was received for these choices.', M, y, { size: 11 })
    footers()
    return
  }

  const areas = stats.starSpread
    .map((row) => {
      const n = row.stars.reduce((a, b) => a + b, 0)
      return { key: row.key, n, average: n ? round1(row.stars.reduce((a, c, i) => a + c * (i + 1), 0) / n) : 0 }
    })
    .filter((a) => a.n > 0)
    .sort((a, b) => b.average - a.average)
  if (areas.length) {
    const best = areas[0]
    const note =
      `Strongest: ${AREA_NAMES[best.key]} (${best.average}).` +
      (stats.lowestCategory ? ` Needs the most work: ${stats.lowestCategory.label} (${stats.lowestCategory.value}).` : '')
    section('Ratings by area', note, areas.length * 18)
    bars(areas.map((a) => ({ label: AREA_NAMES[a.key], value: a.average, text: `${a.average} / 5`, color: a.average === best.average ? GOOD : ORANGE })), 5)
  }

  const spread = stats.starSpread.filter((row) => row.stars.some((n) => n > 0))
  if (spread.length) {
    const worst = mostLowRatings(stats.starSpread)
    section('Spread of stars', worst ? `Most 1-2 star ratings: ${worst.label} (${worst.percent}%).` : 'How each area splits from 1 to 5 stars.', spread.length * 19 + 20)
    stacked(spread.map((row) => ({ label: row.label, parts: row.stars })), STAR_COLORS)
    legend(STAR_COLORS.map((c, i) => [`${i + 1} star`, c.bar]))
    y += 12
  }

  // ---------- over time ----------
  const points = ratingPoints(stats.trend, granularity)
  if (points.length > 1) {
    const labels = points.map((p) => p.label)
    const dashed = previous ? previousOverall(previous.trend, granularity) : null
    const per = `per ${granularity}`

    const rated = points.map((p) => p.overall).filter((v): v is number => v != null)
    const floor = Math.max(0, Math.floor(Math.min(...rated, 4) - 0.5))
    section('Rating trend', `Overall rating ${per}. ${change(stats.avgOverall || null, previous?.avgOverall || null, 'the previous period')}`, 150)
    chart({ labels, values: points.map((p) => p.overall), dashed, min: floor, max: 5, ticks: Array.from({ length: 5 - floor + 1 }, (_, i) => floor + i), height: 100 })
    if (dashed?.some((v) => v != null)) legend([['This period', BROWN], ['Previous period', PREVIOUS]])
    y += 10

    const counts = points.map((p) => p.count)
    const before = previous ? previousCounts(previous.trend, granularity) : null
    const top = Math.max(...counts, ...(before ?? []), 1)
    const busiest = points.reduce((a, b) => (b.count > a.count ? b : a))
    section('Feedback volume', `Responses ${per}. Busiest: ${busiest.label} (${busiest.count}).`, 140)
    chart({ labels, values: counts, dashed: before, min: 0, max: Math.ceil(top * 1.15), ticks: [0, Math.ceil(top / 2), top].filter((v, i, a) => a.indexOf(v) === i), columns: true, height: 90 })
    if (before?.some((v) => v > 0)) legend([['This period', '#D68A52'], ['Previous period', PREVIOUS]])
    y += 10

    const nps = npsPoints(stats.npsTrend, granularity)
    if (nps.some((p) => p.score != null)) {
      section('Net Promoter Score trend', `${npsMeaning(stats.nps.score)} ${change(stats.nps.score, previous?.nps.score, 'the previous period')}`, 150)
      const earlier = previous ? previousNps(previous.npsTrend, granularity) : null
      chart({ labels: nps.map((p) => p.label), values: nps.map((p) => p.score), dashed: earlier, min: -100, max: 100, ticks: [-100, -50, 0, 50, 100], height: 100 })
      if (earlier?.some((v) => v != null)) legend([['This period', BROWN], ['Previous period', PREVIOUS]])
      y += 10
    }
  }

  // ---------- recommending ----------
  if (stats.nps.responses) {
    const { promoters, passives, detractors, responses } = stats.nps
    section('Would guests recommend you?', `${percent(promoters, responses)}% promoters and ${percent(detractors, responses)}% detractors, from ${responses} answers.`, 40)
    stacked([{ label: `NPS ${stats.nps.score}`, parts: [promoters, passives, detractors] }], [
      { bar: GOOD, text: '#FFFFFF' },
      { bar: MID, text: BROWN },
      { bar: LOW, text: '#FFFFFF' },
    ])
    legend([['Promoters (9-10)', GOOD], ['Passives (7-8)', MID], ['Detractors (0-6)', LOW]])
    y += 12
  }

  const drivers = stats.npsDrivers.drivers
  if (drivers) {
    const maxR = Math.max(...drivers.map((d) => d.r), 0.01)
    section('What drives NPS', driverSummary(drivers), drivers.length * 18 + 20)
    bars(
      drivers.map((d) => ({
        label: AREA_NAMES[d.key],
        value: Math.max(0, d.r),
        text: `${d.avg} / 5`,
        color: d.tag === 'fix' ? LOW : d.tag === 'strength' ? GOOD : '#D9CDC2',
      })),
      maxR
    )
    y -= 4
    legend([['Fix first', LOW], ['Strength', GOOD], ['Lower priority', '#D9CDC2'], ['Longer bar = closer link with recommending', '#FFFFFF']])
    y += 12
  }

  // ---------- places ----------
  const places = [
    ...stats.branchComparison.map((b) => ({ name: BRANCHES[b.branch] || b.branch, ...b })),
    ...stats.outletComparison.map((o) => ({ name: OUTLETS[o.outlet] || o.outlet, ...o })),
  ]
  if (places.length) {
    section('Branches and outlets', 'Average rating by area. Darker is better.', places.length * 20 + 30)
    table(
      ['', ...RATED_AREAS.map((a) => a.label), 'Responses'],
      places.map((p) => [p.name, ...RATED_AREAS.map((a) => p[a.key] ?? '-'), p.count]),
      {
        styles: { font: 'helvetica', fontSize: 8, textColor: BROWN, halign: 'center', cellPadding: { top: 6, bottom: 6, left: 2, right: 2 }, lineColor: '#FFFFFF', lineWidth: 1 },
        headStyles: { fontStyle: 'bold', textColor: GREY, fillColor: '#FFFFFF', fontSize: 6.8 },
        columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 104 } },
        didParseCell: (cell) => {
          const v = cell.cell.raw
          if (cell.section !== 'body' || cell.column.index === 0 || cell.column.index > RATED_AREAS.length || typeof v !== 'number') return
          const shade = heat(v)
          cell.cell.styles.fillColor = shade.fill
          cell.cell.styles.textColor = shade.text
        },
      }
    )
    text(`All time, every branch and outlet: ${stats.grandAverageOverall.avg} / 5 from ${stats.grandAverageOverall.count} responses.`, M, y - 10, { size: 8, color: GREY })
    y += 16
  }

  // ---------- when and how ----------
  const days = stats.byWeekday
  if (days.some((d) => d.count > 0)) {
    const busyDay = days.reduce((a, b) => (b.count > a.count ? b : a))
    const busyHour = stats.byHour.reduce((a, b) => (b.count > a.count ? b : a))
    section('Busy times', `Most feedback comes on ${busyDay.label}. Busiest hour: ${String(busyHour.hour).padStart(2, '0')}:00.`, 130)
    const top = Math.max(...days.map((d) => d.count), 1)
    chart({ labels: days.map((d) => d.label), values: days.map((d) => d.count), min: 0, max: Math.ceil(top * 1.15), ticks: [0, top], columns: true, height: 80 })
    y += 10
  }

  if (stats.howHeard.length) {
    const total = stats.howHeard.reduce((a, h) => a + h.count, 0)
    const rows = [...stats.howHeard].sort((a, b) => b.count - a.count)
    section('How guests heard about us', `Most common: ${rows[0].label} (${percent(rows[0].count, total)}%).`, rows.length * 18)
    bars(rows.map((h) => ({ label: h.label, value: h.count, text: `${h.count}` })), rows[0].count)
  }

  // ---------- people and groups ----------
  const staff = stats.staffLeaderboard
  if (staff.length) {
    const ranked = staff.filter((s) => s.ranked)
    const note = ranked.length
      ? `Top rated: ${ranked[0].name} (${ranked[0].avgOverall} from ${ranked[0].count} responses). Fewer than ${MIN_RATINGS_TO_RANK} responses are not ranked.`
      : `Nobody has the ${MIN_RATINGS_TO_RANK} responses needed to be ranked yet.`
    section('Staff', note, Math.min(staff.length, NAMED) * 20 + 30)
    table(
      ['Rank', 'Name', 'Overall', 'Food', 'Service', 'Ambiance', 'Responses'],
      staff.slice(0, NAMED).map((s, i) => [s.ranked ? `${i + 1}` : '-', s.name, s.avgOverall, s.avgFood, s.avgService, s.avgAmbiance, s.count])
    )
    if (staff.length > NAMED) {
      text(`and ${staff.length - NAMED} more on the dashboard.`, M, y - 12, { size: 8, color: GREY })
      y += 8
    }
  }

  if (stats.collectionVolume.length) {
    const rows = stats.collectionVolume.slice(0, NAMED)
    section('Who collected the feedback', '', rows.length * 18)
    bars(rows.map((c) => ({ label: c.name, value: c.count, text: `${c.count}` })), rows[0].count)
  }

  if (stats.groupSummary.length) {
    section('Event groups', '', Math.min(stats.groupSummary.length, NAMED) * 20 + 30)
    table(
      ['Group', 'Responses', 'Rating', 'NPS'],
      stats.groupSummary.slice(0, NAMED).map((g) => [g.name, g.responses, `${g.avgOverall} / 5`, g.nps ?? '-'])
    )
  }

  // ---------- in guests' words ----------
  const themes = themeReport(stats.commentThemes, previous?.commentThemes.themes)
  const mentioned = themes.rows.filter((t) => t.mentions > 0)
  if (mentioned.length) {
    section('What guests write about', themes.summary, mentioned.length * 19 + 20)
    stacked(
      mentioned.map((t) => ({ label: t.label, parts: [t.unhappy, t.mentions - t.unhappy], text: `${t.mentions} ${t.mentions === 1 ? 'mention' : 'mentions'}` })),
      [{ bar: LOW, text: '#FFFFFF' }, { bar: GOOD, text: '#FFFFFF' }],
      Math.max(...mentioned.map((t) => t.mentions))
    )
    legend([['Unhappy guests', LOW], ['Happy guests', GOOD]])
    y += 12
  }

  const place = (r: Listed) =>
    [BRANCHES[r.branch] || r.branch, r.outlet ? OUTLETS[r.outlet] || r.outlet : '', fmtDate(r.createdAt, { day: 'numeric', month: 'short' }, 'en-GB')]
      .filter(Boolean)
      .join(' · ')

  function quotes(list: { heading: string; comment: string | null }[], color: string) {
    for (const q of list) {
      const lines = q.comment ? wrap(shorten(q.comment, 240), W - 24, 9) : []
      const h = 22 + lines.length * 11.5
      room(h + 8)
      box(M, y, W, h, TINT, 5)
      box(M, y, 3, h, color)
      text(q.heading, M + 12, y + 14, { size: 8, bold: true, color: GREY })
      lines.forEach((line, i) => text(line, M + 12, y + 27 + i * 11.5, { color: BROWN }))
      y += h + 8
    }
    y += 8
  }

  if (stats.needsAttention.length) {
    const shown = stats.needsAttention.slice(0, ATTENTION_SHOWN)
    const rest = stats.needsAttentionCount - shown.length
    section('Needs attention', `${stats.needsAttentionCount} open. The newest are shown${rest > 0 ? `; ${rest} more on the dashboard` : ''}.`, 50)
    quotes(shown.map((r) => ({ heading: `${place(r)}  |  ${r.reasons.join(', ')}`, comment: r.comment })), LOW)
  }

  const praise = stats.bestFeedback.filter((r) => r.comment?.trim()).slice(0, PRAISE_SHOWN)
  if (praise.length) {
    section('What guests loved', 'Recent comments from guests who rated every area 4 or 5.', 50)
    quotes(praise.map((r) => ({ heading: place(r), comment: r.comment })), GOOD)
  }

  footers()

  function footers() {
    const pages = doc.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i)
      if (i > 1) box(0, 0, pageW, 3, ORANGE)
      rule(M, pageH - 32, pageW - M, pageH - 32)
      text(`Hunters Paradise F&B  ·  ${input.scope}  ·  Generated ${input.generated}`, M, pageH - 20, { size: 7.5, color: GREY })
      text(`${i} / ${pages}`, pageW - M, pageH - 20, { size: 7.5, color: GREY, align: 'right' })
    }
  }
}

// "1 Dec 2026 to 7 Dec 2026", or what is missing from it.
export function periodText(from: string, to: string) {
  const day = (d: string) => fmtDate(`${d}T12:00:00+03:00`, { day: 'numeric', month: 'short', year: 'numeric' }, 'en-GB')
  if (!from && !to) return 'All time'
  return `${from ? day(from) : 'The beginning'} to ${to ? day(to) : 'today'}`
}
