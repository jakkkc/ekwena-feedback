// Turns the dashboard's daily trend into day, week or month points, and lines up the previous
// period for comparison. Averages are weighted by how many ratings each day had.
import { dayLabel } from '@/lib/time'

export const AREAS = [
  { key: 'overall', label: 'Overall', color: '#BF6B34' },
  { key: 'food', label: 'Food', color: '#2E7D32' },
  { key: 'service', label: 'Service', color: '#1565C0' },
  { key: 'ambiance', label: 'Ambiance', color: '#8E24AA' },
  { key: 'hostess', label: 'Hostess', color: '#00838F' },
  { key: 'beverage', label: 'Beverage', color: '#AD1457' },
  { key: 'menu', label: 'Menu', color: '#6D4C41' },
  { key: 'cleanliness', label: 'Cleanliness', color: '#546E7A' },
  { key: 'wifi', label: 'Wifi', color: '#7CB342' },
] as const

export type AreaKey = (typeof AREAS)[number]['key']
export type RatedArea = Exclude<AreaKey, 'overall'>

// [sum of ratings, number of ratings] for one day.
export type AreaTotals = Record<RatedArea, [number, number]>

export type TrendDay = {
  date: string
  count: number
  overallSum: number
  areas: AreaTotals
}

export type NpsDay = { date: string; promoters: number; detractors: number; responses: number }

export type Granularity = 'day' | 'week' | 'month'

export function autoGranularity(days: number): Granularity {
  if (days <= 31) return 'day'
  if (days <= 180) return 'week'
  return 'month'
}

function bucketKey(index: number, date: string, g: Granularity) {
  if (g === 'day') return date
  if (g === 'week') return String(Math.floor(index / 7))
  return date.slice(0, 7)
}

function bucketLabel(first: string, last: string, g: Granularity) {
  if (g === 'day') return dayLabel(first)
  if (g === 'week') return first === last ? dayLabel(first) : `${dayLabel(first)} – ${dayLabel(last)}`
  return dayLabel(first, { month: 'short', year: 'numeric' })
}

function groupDays<T extends { date: string }>(days: T[], g: Granularity) {
  const groups: { key: string; items: T[] }[] = []
  days.forEach((d, i) => {
    const key = bucketKey(i, d.date, g)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push(d)
    else groups.push({ key, items: [d] })
  })
  return groups
}

const round1 = (n: number) => Math.round(n * 10) / 10

export type RatingPoint = { label: string; count: number } & Record<AreaKey, number | null>

export function ratingPoints(days: TrendDay[], g: Granularity): RatingPoint[] {
  return groupDays(days, g).map(({ items }) => {
    const count = items.reduce((a, d) => a + d.count, 0)
    const point = {
      label: bucketLabel(items[0].date, items[items.length - 1].date, g),
      count,
      overall: count ? round1(items.reduce((a, d) => a + d.overallSum, 0) / count) : null,
    } as RatingPoint
    for (const a of AREAS) {
      if (a.key === 'overall') continue
      const sum = items.reduce((s, d) => s + d.areas[a.key][0], 0)
      const n = items.reduce((s, d) => s + d.areas[a.key][1], 0)
      point[a.key] = n ? round1(sum / n) : null
    }
    return point
  })
}

export function npsPoints(days: NpsDay[], g: Granularity) {
  return groupDays(days, g).map(({ items }) => {
    const responses = items.reduce((a, d) => a + d.responses, 0)
    const p = items.reduce((a, d) => a + d.promoters, 0)
    const dt = items.reduce((a, d) => a + d.detractors, 0)
    return {
      label: bucketLabel(items[0].date, items[items.length - 1].date, g),
      score: responses ? Math.round(((p - dt) / responses) * 100) : null,
    }
  })
}

// The previous period's NPS line, matched by position in the same way.
export function previousNps(prev: NpsDay[] | undefined, g: Granularity): (number | null)[] | null {
  if (!prev || g === 'month') return null
  return npsPoints(prev, g).map((p) => p.score)
}

// The previous period's response counts, matched by position in the same way.
export function previousCounts(prev: TrendDay[] | undefined, g: Granularity): number[] | null {
  if (!prev || g === 'month') return null
  return ratingPoints(prev, g).map((p) => p.count)
}

// The previous period's overall line, matched to the current points by position
// (first day with first day, first week with first week). Months do not line up, so no line there.
export function previousOverall(prev: TrendDay[] | undefined, g: Granularity): (number | null)[] | null {
  if (!prev || g === 'month') return null
  return ratingPoints(prev, g).map((p) => p.overall)
}
