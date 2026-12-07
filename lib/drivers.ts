// "What drives NPS": which rating areas move most closely with the recommend score.
// Ported from Paradise Voices. It shows a link between the two, not proof of cause.
import { FIELDS, RATED_AREAS, type RatingRow } from '@/lib/areaStats'
import type { RatedArea } from '@/lib/trend'

export const DRIVER_MIN_PAIRS = 30 // responses with both a rating and a recommend score
export const DRIVER_MIN_AREA = 10 // answers an area needs before it is listed
export const MIN_LINK = 0.1 // weaker links than this are not worth acting on

export type Driver = {
  key: RatedArea
  label: string
  r: number // -1 to 1
  avg: number
  weakRank: number // 1 = lowest scoring area
  tag: 'fix' | 'strength' | 'lower'
}

export type Drivers = { paired: number; drivers: Driver[] | null }

function pearson(pairs: [number, number][]): number | null {
  const n = pairs.length
  const mx = pairs.reduce((a, p) => a + p[0], 0) / n
  const my = pairs.reduce((a, p) => a + p[1], 0) / n
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (const [x, y] of pairs) {
    sxy += (x - mx) * (y - my)
    sxx += (x - mx) ** 2
    syy += (y - my) ** 2
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null
}

function median(values: number[]) {
  const s = [...values].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function computeDrivers(rows: (RatingRow & { nps_score?: number | null })[]): Drivers {
  const withNps = rows.filter((r) => typeof r.nps_score === 'number')
  const paired = withNps.filter((r) => RATED_AREAS.some((a) => typeof r[FIELDS[a.key]] === 'number')).length
  if (paired < DRIVER_MIN_PAIRS) return { paired, drivers: null }

  const drivers: Driver[] = []
  for (const { key, label } of RATED_AREAS) {
    const field = FIELDS[key]
    const pairs = withNps
      .filter((r) => typeof r[field] === 'number')
      .map((r) => [r[field] as number, r.nps_score as number] as [number, number])
    if (pairs.length < DRIVER_MIN_AREA) continue
    const r = pearson(pairs)
    if (r === null) continue
    const all = rows.map((row) => row[field]).filter((v): v is number => typeof v === 'number')
    const avg = Math.round((all.reduce((a, b) => a + b, 0) / all.length) * 10) / 10
    drivers.push({ key, label, r, avg, weakRank: 0, tag: 'lower' })
  }
  if (!drivers.length) return { paired, drivers: null }
  drivers.sort((a, b) => b.r - a.r)

  const midLink = median(drivers.map((d) => d.r))
  const midScore = median(drivers.map((d) => d.avg))
  const weakestFirst = [...drivers].sort((a, b) => a.avg - b.avg)
  for (const d of drivers) {
    d.weakRank = weakestFirst.indexOf(d) + 1
    // "Fix first" = matters more than most and scores below the typical area,
    // so two areas showing the same score are never tagged differently for it.
    d.tag = d.r >= midLink && d.r > MIN_LINK ? (d.avg < midScore ? 'fix' : 'strength') : 'lower'
  }
  return { paired, drivers }
}

function ordinal(n: number) {
  const tail = n % 100
  const suffix = tail >= 11 && tail <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'
  return `${n}${suffix}`
}

// The plain-English sentence above the bars.
export function driverSummary(drivers: Driver[]): string {
  const top = drivers[0]
  if (top.r <= MIN_LINK) return 'No area is clearly linked to whether guests recommend you in this period.'
  let text = `${top.label} matters most to whether guests recommend you`
  if (top.tag === 'fix') {
    const weakest = top.weakRank === 1 ? 'weakest' : `${ordinal(top.weakRank)} weakest`
    text += `, and it's your ${weakest} area (${top.avg}). Improving it is likely to lift NPS most.`
  } else if (top.weakRank === drivers.length) {
    text += `, and it's already your strongest area (${top.avg}): protect it.`
  } else {
    text += ` (it scores ${top.avg}).`
  }
  const fix = drivers.find((d) => d.tag === 'fix')
  if (fix && fix !== top) text += ` Biggest opportunity: ${fix.label} (matters a lot, scores ${fix.avg}).`
  return text
}
