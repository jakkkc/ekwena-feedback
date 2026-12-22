// What each hover card says: a title, a few named numbers and one plain sentence.
// Wording only. Every number comes in already worked out.
import { MIN_FOR_AVERAGE, MIN_RATINGS_TO_RANK, RATED_AREAS } from '@/lib/areaStats'
import { GOOD, LOW, MID, PREVIOUS, STAR_COLORS, seriesColor } from '@/lib/palette'
import { AREAS, type AreaKey, type RatedArea, type RatingPoint } from '@/lib/trend'
import type { Driver } from '@/lib/drivers'

export type TipRow = { label: string; value: string | number; color?: string }
export type TipData = { title: string; rows?: TipRow[]; note?: string }

const percent = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const value = (v: number | null | undefined, suffix = '') => (v == null ? '-' : `${v}${suffix}`)

// "0.3 higher than the period before", or '' when there is nothing to compare with.
export function change(now: number | null | undefined, before: number | null | undefined, than = 'the period before', unit = '') {
  if (now == null || before == null) return ''
  const d = Math.round((now - before) * 10) / 10
  if (d === 0) return `The same as ${than}.`
  return `${Math.abs(d)}${unit} ${d > 0 ? 'higher' : 'lower'} than ${than}.`
}

const sentences = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

export function npsMeaning(score: number | null) {
  if (score == null) return 'No recommend scores here.'
  if (score > 0) return 'More guests would recommend you than not.'
  if (score < 0) return 'More guests are unlikely to recommend you than would.'
  return 'As many guests are unlikely to recommend you as would.'
}

// --- Headline cards ---

export function totalTip(total: number, comments: number, previous?: number): TipData {
  return {
    title: 'Total Feedback',
    rows: [
      { label: 'Responses', value: total },
      { label: 'With a written comment', value: comments },
      ...(previous == null ? [] : [{ label: 'Previous period', value: previous, color: PREVIOUS }]),
    ],
    note: sentences(change(total, previous), 'Tap to read them all.'),
  }
}

export function overallTip(overall: number, food: number, service: number, ambiance: number, previous?: number): TipData {
  return {
    title: 'Overall average',
    rows: [
      { label: 'Food', value: value(food || null, ' / 5') },
      { label: 'Service', value: value(service || null, ' / 5') },
      { label: 'General Ambiance', value: value(ambiance || null, ' / 5') },
      ...(previous ? [{ label: 'Previous period', value: `${previous} / 5`, color: PREVIOUS }] : []),
    ],
    note: sentences('The average of these three areas.', change(overall || null, previous || null)),
  }
}

type Nps = { score: number | null; promoters: number; passives: number; detractors: number; responses: number }

export function npsTip(nps: Nps, previous?: number | null): TipData {
  return {
    title: 'Net Promoter Score',
    rows: [
      { label: 'Promoters (9-10)', value: nps.promoters, color: GOOD },
      { label: 'Passives (7-8)', value: nps.passives, color: MID },
      { label: 'Detractors (0-6)', value: nps.detractors, color: LOW },
      ...(previous == null ? [] : [{ label: 'Previous score', value: previous, color: PREVIOUS }]),
    ],
    note: sentences(npsMeaning(nps.score), change(nps.score, previous)),
  }
}

export function csatTip(satisfied: number, total: number, now: number | null, previous?: number | null): TipData {
  return {
    title: 'Satisfaction (CSAT)',
    rows: previous == null ? [] : [{ label: 'Previous period', value: `${previous}%`, color: PREVIOUS }],
    note: sentences(
      total ? `${satisfied} of ${total} star ratings were 4 or 5.` : 'No star ratings yet.',
      change(now, previous, 'the period before', ' points')
    ),
  }
}

export function repeatTip(repeat: number, contacts: number, previous?: number): TipData {
  return {
    title: 'Repeat Guests',
    rows: [
      { label: 'Came back', value: repeat },
      { label: 'Entries with contact details', value: contacts },
      ...(previous == null ? [] : [{ label: 'Previous period', value: previous, color: PREVIOUS }]),
    ],
    note: 'Counts phone numbers and emails left more than once in these dates.',
  }
}

// --- Areas ---

// One area's average with how its stars split. `stars` is [1 star, ... 5 star] counts.
export function areaTip(title: string, average: number, stars: number[]): TipData {
  const total = stars.reduce((a, b) => a + b, 0)
  const low = stars[0] + stars[1]
  if (!total) return { title, note: 'Nobody rated this in the chosen period.' }
  return {
    title,
    rows: [
      { label: 'Average', value: `${average} / 5` },
      { label: 'Ratings', value: total },
      { label: '4-5 stars', value: `${percent(stars[3] + stars[4], total)}%`, color: GOOD },
      { label: '1-2 stars', value: `${percent(low, total)}%`, color: LOW },
    ],
    note: low ? `${count(low, 'rating was', 'ratings were')} low. Tap to read them.` : 'No low ratings here.',
  }
}

export function starTip(area: string, star: number, n: number, total: number): TipData {
  return {
    title: `${area}: ${star} star`,
    rows: [
      { label: 'Ratings', value: n, color: STAR_COLORS[star - 1].bar },
      { label: 'Share', value: `${percent(n, total)}%` },
    ],
    note: `Out of ${count(total, 'rating')} for ${area}.`,
  }
}

export function splitTip(a: { label: string; average: number; n: number }, b: { label: string; average: number; n: number }): TipData {
  const gap = Math.round(Math.abs(a.average - b.average) * 100) / 100
  const ahead = a.average > b.average ? a : b
  return {
    title: `${a.label} and ${b.label.toLowerCase()}`,
    rows: [
      { label: `${a.label} (${a.n})`, value: `${a.average} / 5` },
      { label: `${b.label} (${b.n})`, value: `${b.average} / 5` },
    ],
    note: gap === 0 ? 'Both rate you the same.' : `${ahead.label} rate you ${gap} higher.`,
  }
}

// A branch or outlet: every area, with the ones on the chart carrying their colour.
export function placeTip(
  name: string,
  responses: number,
  averages: Partial<Record<RatedArea, number | null>>,
  charted: RatedArea[] = [],
  note?: string
): TipData {
  const rated = RATED_AREAS.filter((a) => averages[a.key] != null).sort((a, b) => averages[b.key]! - averages[a.key]!)
  const best = rated[0]
  const worst = rated[rated.length - 1]
  return {
    title: `${name} · ${count(responses, 'response')}`,
    rows: rated.map((a) => ({
      label: a.label,
      value: `${averages[a.key]} / 5`,
      color: charted.includes(a.key) ? seriesColor(charted, a.key) : undefined,
    })),
    note: sentences(
      best && worst && averages[best.key] !== averages[worst.key] && `Strongest: ${best.label}. Weakest: ${worst.label}.`,
      note
    ),
  }
}

// --- Trends ---

export function ratingTrendTip(point: RatingPoint & { previous?: number | null }, shown: AreaKey[]): TipData {
  const rows: TipRow[] = AREAS.filter((a) => shown.includes(a.key)).map((a) => ({
    label: a.label,
    value: value(point[a.key], ' / 5'),
    color: seriesColor(shown, a.key),
  }))
  if (point.previous != null) rows.push({ label: 'Previous period (overall)', value: `${point.previous} / 5`, color: PREVIOUS })
  return {
    title: point.label,
    rows,
    note: point.count
      ? sentences(`From ${count(point.count, 'response')}.`, change(point.overall, point.previous, 'the same point before'))
      : 'No responses in this stretch.',
  }
}

export function volumeTip(point: { label: string; count: number; previousCount?: number | null }): TipData {
  const d = point.previousCount == null ? null : point.count - point.previousCount
  return {
    title: point.label,
    rows: [
      { label: 'Responses', value: point.count, color: '#D68A52' },
      ...(point.previousCount == null ? [] : [{ label: 'Previous period', value: point.previousCount, color: PREVIOUS }]),
    ],
    note:
      d == null ? undefined : d === 0 ? 'The same as the same point before.' : `${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'} than the same point before.`,
  }
}

export function npsTrendTip(point: {
  label: string
  score: number | null
  responses: number
  promoters: number
  detractors: number
  previous?: number | null
}): TipData {
  if (!point.responses) return { title: point.label, note: 'No recommend scores in this stretch.' }
  return {
    title: point.label,
    rows: [
      { label: 'NPS', value: value(point.score), color: '#3E2723' },
      { label: 'Promoters', value: point.promoters, color: GOOD },
      { label: 'Passives', value: point.responses - point.promoters - point.detractors, color: MID },
      { label: 'Detractors', value: point.detractors, color: LOW },
      ...(point.previous == null ? [] : [{ label: 'Previous period', value: point.previous, color: PREVIOUS }]),
    ],
    note: sentences(npsMeaning(point.score), change(point.score, point.previous, 'the same point before')),
  }
}

export function driverStrength(r: number) {
  if (r >= 0.5) return 'Strong'
  if (r >= 0.3) return 'Some'
  if (r >= 0.1) return 'Weak'
  return 'No clear link'
}

export function driverTip(d: Driver): TipData {
  const why = {
    fix: 'Fix first: it matters more than most areas to recommending, and scores below the typical one.',
    strength: 'Strength: it matters more than most areas to recommending, and holds its score. Protect it.',
    lower: 'Lower priority: the recommend score depends less on it than on other areas.',
  }[d.tag]
  return {
    title: d.label,
    rows: [
      { label: 'Link with recommending', value: `${driverStrength(d.r)} (${d.r.toFixed(2)})` },
      { label: 'Average score', value: `${d.avg} / 5` },
    ],
    note: why,
  }
}

export function busyTip(title: string, responses: number, total: number, average: number | null): TipData {
  return {
    title,
    rows: [
      { label: 'Responses', value: responses, color: '#D68A52' },
      { label: 'Share of all', value: `${percent(responses, total)}%` },
      ...(responses >= MIN_FOR_AVERAGE ? [{ label: 'Average rating', value: value(average, ' / 5'), color: '#3E2723' }] : []),
    ],
    note: responses && responses < MIN_FOR_AVERAGE ? `Too few to show a rating (needs ${MIN_FOR_AVERAGE}).` : undefined,
  }
}

export function npsGroupTip(name: string, n: number, total: number): TipData {
  const meaning: Record<string, [string, string, string]> = {
    Promoters: ['9-10', GOOD, 'Likely to recommend you. They raise the score.'],
    Passives: ['7-8', MID, 'Satisfied but not enthusiastic. They count in the total only.'],
    Detractors: ['0-6', LOW, 'Unlikely to recommend you. They lower the score.'],
  }
  const [range, color, note] = meaning[name] ?? ['', MID, '']
  return {
    title: `${name} (${range})`,
    rows: [
      { label: 'Guests', value: n, color },
      { label: 'Share', value: `${percent(n, total)}%` },
    ],
    note,
  }
}

// A count out of a total: "how heard" answers and responses collected.
export function shareTip(title: string, label: string, n: number, total: number, note?: string): TipData {
  return {
    title,
    rows: [
      { label, value: n, color: '#D68A52' },
      { label: 'Share', value: `${percent(n, total)}%` },
    ],
    note,
  }
}

// --- People, groups, comments ---

export function channelTip(
  r: { label: string; count: number; avg: number | null; nps: number | null },
  total: number
): TipData {
  const rows: TipRow[] = [
    { label: 'Responses', value: r.count, color: '#BF6B34' },
    { label: 'Share', value: `${percent(r.count, total)}%` },
  ]
  if (r.avg != null) rows.push({ label: 'Average rating', value: `${r.avg} / 5` })
  if (r.nps != null) rows.push({ label: 'NPS', value: r.nps })
  return { title: r.label, rows, note: r.avg != null ? 'Average of every star rating these guests gave, except Wifi.' : undefined }
}

export function staffTip(
  s: {
    name: string
    ranked: boolean
    count: number
    avgFood: number
    avgService: number
    avgAmbiance: number
    avgHostess: number
    avgBeverage: number
    avgMenu: number
    avgCleanliness: number
    avgNps: number
  },
  position: number
): TipData {
  const rows = (
    [
      ['Food', s.avgFood],
      ['Service', s.avgService],
      ['Ambiance', s.avgAmbiance],
      ['Hostess', s.avgHostess],
      ['Beverage', s.avgBeverage],
      ['Menu', s.avgMenu],
      ['Cleanliness', s.avgCleanliness],
    ] as const
  )
    .filter(([, v]) => v)
    .map(([label, v]) => ({ label, value: `${v} / 5` }) as TipRow)
  if (s.avgNps) rows.push({ label: 'Recommend score', value: `${s.avgNps} / 10` })
  return {
    title: `${s.name} · ${count(s.count, 'response')}`,
    rows,
    note: s.ranked ? `Ranked #${position}.` : `Not ranked yet: needs ${MIN_RATINGS_TO_RANK} responses.`,
  }
}

export function groupTip(g: { name: string; responses: number; unhappy: number; avgOverall: number; nps: number | null }): TipData {
  return {
    title: `${g.name} · ${count(g.responses, 'response')}`,
    rows: [
      { label: 'Average rating', value: `${g.avgOverall} / 5` },
      { label: 'NPS', value: value(g.nps) },
      { label: 'Happy', value: `${percent(g.responses - g.unhappy, g.responses)}%`, color: GOOD },
      { label: 'Unhappy', value: `${percent(g.unhappy, g.responses)}%`, color: LOW },
    ],
    note: 'Tap the group name to read its feedback.',
  }
}

export function themeTip(t: { label: string; mentions: number; unhappy: number; before: number | null }): TipData {
  return {
    title: t.label,
    rows: [
      { label: 'Mentions', value: t.mentions },
      { label: 'Happy guests', value: `${t.mentions - t.unhappy} (${percent(t.mentions - t.unhappy, t.mentions)}%)`, color: GOOD },
      { label: 'Unhappy guests', value: `${t.unhappy} (${percent(t.unhappy, t.mentions)}%)`, color: LOW },
      ...(t.before == null ? [] : [{ label: 'Mentions before', value: t.before, color: PREVIOUS }]),
    ],
    note: t.mentions ? 'Tap to read the newest comments.' : 'Not mentioned in this period.',
  }
}

export function attentionTip(reasons: string[]): TipData {
  return {
    title: 'Why this is flagged',
    rows: reasons.map((r) => ({ label: r, value: '', color: LOW })),
    note: 'Set what counts as low in Settings.',
  }
}

export function bestTip(ratings: (number | null | undefined)[]): TipData {
  const given = ratings.filter((r): r is number => typeof r === 'number')
  const fives = given.filter((r) => r === 5).length
  return {
    title: 'Why this is listed',
    rows: [
      { label: 'Areas rated', value: given.length },
      { label: 'Given 5 stars', value: fives, color: GOOD },
    ],
    note: 'Every area the guest rated got 4 or 5 stars (Wifi is not checked).',
  }
}

export function visitsTip(visits: number): TipData {
  return { title: 'Repeat guest', note: `This phone number or email appears ${visits} times in the chosen dates.` }
}

// --- Compare tab ---

export function compareTip(
  line: { label: string; a: number | null; b: number | null; better: 'high' | 'low' | 'none'; suffix?: string },
  labelA: string,
  labelB: string
): TipData {
  const { a, b, better, suffix = '' } = line
  const d = a == null || b == null ? null : Math.round((a - b) * 100) / 100
  let note = 'One side has nothing to compare.'
  if (d === 0) note = 'Both sides are equal.'
  else if (d != null && better === 'none') note = `A has ${Math.abs(d)} ${d > 0 ? 'more' : 'fewer'}.`
  else if (d != null) note = `${(better === 'high' ? d > 0 : d < 0) ? labelA : labelB} does better here, by ${Math.abs(d)}${suffix}.`
  return {
    title: line.label,
    rows: [
      { label: `A: ${labelA}`, value: value(a, suffix), color: '#BF6B34' },
      { label: `B: ${labelB}`, value: value(b, suffix), color: '#5D4037' },
    ],
    note,
  }
}
