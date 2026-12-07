// Per-area numbers for the dashboard's comparison and spread charts, and the leaderboard order.
import { AREAS, type RatedArea } from '@/lib/trend'

export const FIELDS = {
  food: 'food_rating',
  service: 'service_rating',
  ambiance: 'ambiance_rating',
  hostess: 'hostess_rating',
  beverage: 'wait_time_rating',
  menu: 'value_rating',
  cleanliness: 'cleanliness_rating',
  wifi: 'wifi_rating',
} as const satisfies Record<RatedArea, string>

export type RatingRow = Partial<Record<(typeof FIELDS)[RatedArea], number | null>>

export const RATED_AREAS = AREAS.filter((a) => a.key !== 'overall') as Extract<(typeof AREAS)[number], { key: RatedArea }>[]

function ratingsFor(rows: RatingRow[], area: RatedArea): number[] {
  return rows.map((r) => r[FIELDS[area]]).filter((v): v is number => typeof v === 'number')
}

// Average per area; null (not 0) when nobody rated it, so charts leave a gap.
export function areaAverages(rows: RatingRow[]): Record<RatedArea, number | null> {
  const out = {} as Record<RatedArea, number | null>
  for (const { key } of RATED_AREAS) {
    const v = ratingsFor(rows, key)
    out[key] = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
  }
  return out
}

// How many 1, 2, 3, 4 and 5 star ratings each area got.
export function starSpread(rows: RatingRow[]) {
  return RATED_AREAS.map(({ key, label }) => {
    const stars = [0, 0, 0, 0, 0]
    for (const v of ratingsFor(rows, key)) {
      if (v >= 1 && v <= 5) stars[v - 1]++
    }
    return { key, label, stars }
  })
}

// The area with the biggest share of 1-2 star ratings. Areas with only a few ratings are skipped.
export function mostLowRatings(spread: { label: string; stars: number[] }[]) {
  let worst: { label: string; percent: number } | null = null
  for (const { label, stars } of spread) {
    const total = stars.reduce((a, b) => a + b, 0)
    if (total < COMPARE_MIN) continue
    const percent = Math.round(((stars[0] + stars[1]) / total) * 100)
    if (percent > (worst?.percent ?? 0)) worst = { label, percent }
  }
  return worst
}

// Staff with only a few ratings are not ranked: one 5-star response says very little.
export const MIN_RATINGS_TO_RANK = 5

// Other fixed limits. The help text (lib/help.ts) quotes them.
export const COMPARE_MIN = 10 // responses each side needs for a comparison line
export const MIN_FOR_AVERAGE = 5 // responses before Busy times draws a rating
export const LOW_SAMPLE = 10 // Compare warns below this
export const BEST_LIMIT = 20
export const ATTENTION_LIMIT = 20
export const COMMENTS_LIMIT = 10

export function rankStaff<T extends { avgOverall: number; count: number }>(staff: T[]): (T & { ranked: boolean })[] {
  return staff
    .map((s) => ({ ...s, ranked: s.count >= MIN_RATINGS_TO_RANK }))
    .sort((a, b) => Number(b.ranked) - Number(a.ranked) || b.avgOverall - a.avgOverall || b.count - a.count)
}
