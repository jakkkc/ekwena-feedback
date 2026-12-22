// Groups of responses (by how guests heard, or how feedback was collected): how many, and how happy.
import { MIN_FOR_AVERAGE } from '@/lib/areaStats'

export type ChannelRow = { key: string; label: string; count: number; avg: number | null; nps: number | null }

// Average and NPS stay empty (null) until a group has enough responses to mean something.
export function channelRow<T extends { nps_score: number | null }>(
  key: string,
  label: string,
  rows: T[],
  average: (rows: T[]) => number
): ChannelRow {
  const scores = rows.map((r) => r.nps_score).filter((v): v is number => v != null)
  const promoters = scores.filter((v) => v >= 9).length
  const detractors = scores.filter((v) => v <= 6).length
  return {
    key,
    label,
    count: rows.length,
    avg: rows.length >= MIN_FOR_AVERAGE ? average(rows) : null,
    nps: scores.length >= MIN_FOR_AVERAGE ? Math.round(((promoters - detractors) / scores.length) * 100) : null,
  }
}

// The group to flag as lowest. None when there is nothing to compare or the lowest is shared.
export function lowestChannel(rows: ChannelRow[]): string | null {
  const rated = rows.filter((r) => r.avg != null).sort((a, b) => (a.avg as number) - (b.avg as number))
  return rated.length > 1 && rated[0].avg !== rated[1].avg ? rated[0].key : null
}
