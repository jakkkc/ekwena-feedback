import { areaAverages, rankStaff, starSpread, ATTENTION_LIMIT, BEST_LIMIT, COMMENTS_LIMIT, COMPARE_MIN } from '@/lib/areaStats'
import { computeDrivers } from '@/lib/drivers'
import { channelRow } from '@/lib/channels'
import { contactKey } from '@/lib/contact'
import { countThemes } from '@/lib/themes'
import { OUTLET_LABELS } from '@/lib/venues'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { getSettings } from '@/lib/settings'
import { fetchAll } from '@/lib/fetchAll'
import { staffOf, canonicalise } from '@/lib/staffNames'
import { flagReasons, isFlagged } from '@/lib/attention'
import { addDays, dayOf, hourOf, isDay, todayNairobi, weekdayOf } from '@/lib/time'

type FeedbackRow = {
  id: string
  branch: 'cottages' | 'tuuti'
  outlet: string | null
  collected_by: string | null
  served_by: string | null
  served_by_list?: string[] | null
  food_rating: number
  service_rating: number
  ambiance_rating: number
  hostess_rating: number | null
  cleanliness_rating: number | null
  value_rating: number | null
  wait_time_rating: number | null
  wifi_rating: number | null
  nps_score: number | null
  how_heard: string | null
  how_heard_other: string | null
  comment: string | null
  guest_name: string | null
  guest_phone: string | null
  group_name: string | null
  source?: string | null
  created_at: string
  resolved_at: string | null
  resolved_by: string | null
  resolution_note: string | null
}

function average(nums: number[]) {
  if (nums.length === 0) return 0
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
}

// [sum, how many] of the ratings that were given.
function totals(values: (number | null | undefined)[]): [number, number] {
  let sum = 0
  let n = 0
  for (const v of values) {
    if (typeof v === 'number') {
      sum += v
      n++
    }
  }
  return [sum, n]
}

function overallOf(f: FeedbackRow) {
  return (f.food_rating + f.service_rating + f.ambiance_rating) / 3
}

function allCategoriesOverallOf(f: FeedbackRow) {
  const values: number[] = [f.food_rating, f.service_rating, f.ambiance_rating]
  if (f.hostess_rating != null) values.push(f.hostess_rating)
  if (f.cleanliness_rating != null) values.push(f.cleanliness_rating)
  if (f.value_rating != null) values.push(f.value_rating)
  if (f.wait_time_rating != null) values.push(f.wait_time_rating)
  return values.reduce((a, b) => a + b, 0) / values.length
}

const HOW_HEARD_LABELS: Record<string, string> = {
  online: 'Online',
  referral: 'Referral',
  repeat_guest: 'Repeat Guest',
  other: 'Other',
}

const OUTLETS = ['ekwena_restaurant', 'duma_bar', 'eswara_conference_hall', 'ekwena_gardens'] as const

export async function GET(req: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const branchFilter = searchParams.get('branch') || 'all'
  const outletFilter = searchParams.get('outlet') || 'all'
  const rawStart = searchParams.get('startDate')
  const rawEnd = searchParams.get('endDate')
  const startDate = isDay(rawStart) ? rawStart : ''
  const endDate = isDay(rawEnd) ? rawEnd : ''
  const groupFilter = searchParams.get('group') || 'all'

  const supabase = createServiceClient()
  const { data, error } = await fetchAll<FeedbackRow>((from, to) =>
    supabase
      .from('feedback')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to) as never
  )

  if (error || !data) {
    return NextResponse.json({ error: error?.message || 'Failed to load feedback' }, { status: 500 })
  }

  const all = data as FeedbackRow[]

  const matchesDate = (f: FeedbackRow) => {
    if (!startDate && !endDate) return true
    const d = dayOf(f.created_at)
    if (startDate && d < startDate) return false
    if (endDate && d > endDate) return false
    return true
  }
  const matchesBranch = (f: FeedbackRow) => branchFilter === 'all' || f.branch === branchFilter
  const matchesOutlet = (f: FeedbackRow) => outletFilter === 'all' || f.outlet === outletFilter

  const matchesGroup = (f: FeedbackRow) => groupFilter === 'all' || f.group_name === groupFilter

  const filtered = all.filter((f) => matchesBranch(f) && matchesOutlet(f) && matchesDate(f) && matchesGroup(f))

  // --- Core stats (fully filtered scope) ---
  const totalCount = filtered.length
  const avgFoodQuality = average(filtered.map((f) => f.food_rating))
  const avgService = average(filtered.map((f) => f.service_rating))
  const avgGeneralAmbiance = average(filtered.map((f) => f.ambiance_rating))
  const avgHostess = average(filtered.filter((f) => f.hostess_rating != null).map((f) => f.hostess_rating as number))
  const avgAmbianceCleanliness = average(filtered.filter((f) => f.cleanliness_rating != null).map((f) => f.cleanliness_rating as number))
  const avgMenuVariety = average(filtered.filter((f) => f.value_rating != null).map((f) => f.value_rating as number))
  const avgBeverage = average(filtered.filter((f) => f.wait_time_rating != null).map((f) => f.wait_time_rating as number))
  const avgWifi = average(filtered.filter((f) => f.wifi_rating != null).map((f) => f.wifi_rating as number))
  const avgOverall = average(filtered.map(overallOf))

  const categoryAverages = [
    { label: 'Hostess Reception', value: avgHostess },
    { label: 'Beverage Quality', value: avgBeverage },
    { label: 'Food Quality & Options', value: avgFoodQuality },
    { label: 'Menu Variety & Options', value: avgMenuVariety },
    { label: 'Quality of Service', value: avgService },
    { label: 'General Ambiance', value: avgGeneralAmbiance },
    { label: 'Ambiance & Cleanliness', value: avgAmbianceCleanliness },
  ].filter((c) => c.value > 0)
  const lowestCategory = categoryAverages.length
    ? categoryAverages.reduce((min, c) => (c.value < min.value ? c : min))
    : null

  // --- Branch comparison (respects outlet+date filters, ignores branch filter) ---
  const branchScope = all.filter((f) => matchesOutlet(f) && matchesDate(f))
  const branchComparison = (['cottages', 'tuuti'] as const).map((branch) => {
    const rows = branchScope.filter((f) => f.branch === branch)
    return {
      branch,
      ...areaAverages(rows),
      count: rows.length,
    }
  }).filter((b) => b.count > 0)

  // --- Outlet comparison (respects branch+date filters, ignores outlet filter) ---
  const outletScope = all.filter((f) => matchesBranch(f) && matchesDate(f))
  const outletComparison = OUTLETS.map((outlet) => {
    const rows = outletScope.filter((f) => f.outlet === outlet)
    return {
      outlet,
      ...areaAverages(rows),
      count: rows.length,
    }
  }).filter((o) => o.count > 0)

  // --- Trend (custom range if given, else last 14 days) ---
  // Days are Nairobi calendar days. With only one end of the range chosen, the other end
  // defaults to today (or 14 days back) so the trend always matches the chosen dates.
  const trendDates: string[] = []
  const trendEnd = endDate || todayNairobi()
  // With no start date the chart covers everything on record (at most a year back, and never
  // less than 14 days), so "All time" is not cut down to the last two weeks.
  let earliest = addDays(trendEnd, -13)
  if (!startDate) {
    for (const f of filtered) {
      const d = dayOf(f.created_at)
      if (d < earliest) earliest = d
    }
    const limit = addDays(trendEnd, -365)
    if (earliest < limit) earliest = limit
  }
  const trendStart = startDate || earliest
  for (let day = trendStart, guard = 0; day <= trendEnd && guard < 366; day = addDays(day, 1), guard++) {
    trendDates.push(day)
  }
  const dayByRow = new Map<string, string>(filtered.map((f) => [f.id, dayOf(f.created_at)]))
  const trend = trendDates.map((day) => {
    const rows = filtered.filter((f) => dayByRow.get(f.id) === day)
    return {
      date: day,
      avgOverall: rows.length ? average(rows.map(overallOf)) : null,
      count: rows.length,
      // Sums and counts, so the screen can roll days up into weeks or months correctly.
      overallSum: rows.reduce((a, f) => a + overallOf(f), 0),
      areas: {
        food: totals(rows.map((f) => f.food_rating)),
        service: totals(rows.map((f) => f.service_rating)),
        ambiance: totals(rows.map((f) => f.ambiance_rating)),
        hostess: totals(rows.map((f) => f.hostess_rating)),
        beverage: totals(rows.map((f) => f.wait_time_rating)),
        menu: totals(rows.map((f) => f.value_rating)),
        cleanliness: totals(rows.map((f) => f.cleanliness_rating)),
        wifi: totals(rows.map((f) => f.wifi_rating)),
      },
    }
  })

  // --- Recent comments ---
  const recentComments = filtered
    .filter((f) => f.comment && f.comment.trim().length > 0)
    .slice(0, COMMENTS_LIMIT)
    .map((f) => ({
      id: f.id,
      branch: f.branch,
      outlet: f.outlet,
      guestName: f.guest_name,
      comment: f.comment,
      foodRating: f.food_rating,
      serviceRating: f.service_rating,
      ambianceRating: f.ambiance_rating,
      servedBy: f.served_by,
      createdAt: f.created_at,
    }))

  // --- NPS ---
  // --- CSAT: % of ALL individual star ratings (all 7 categories) that are 4 or 5 ---
  const allRatingsFlat: number[] = []
  filtered.forEach((f) => {
    allRatingsFlat.push(f.food_rating, f.service_rating, f.ambiance_rating)
    if (f.hostess_rating != null) allRatingsFlat.push(f.hostess_rating)
    if (f.cleanliness_rating != null) allRatingsFlat.push(f.cleanliness_rating)
    if (f.value_rating != null) allRatingsFlat.push(f.value_rating)
    if (f.wait_time_rating != null) allRatingsFlat.push(f.wait_time_rating)
  })
  const satisfiedCount = allRatingsFlat.filter((r) => r >= 4).length
  const csat = {
    percent: allRatingsFlat.length ? Math.round((satisfiedCount / allRatingsFlat.length) * 1000) / 10 : null,
    satisfiedCount,
    totalRatings: allRatingsFlat.length,
  }

  // --- NPS trend over the same day range as the rating trend ---
  const npsTrend = trendDates.map((day) => {
    const rows = filtered.filter((f) => dayByRow.get(f.id) === day && f.nps_score != null)
    if (rows.length === 0) return { date: day, score: null, responses: 0, promoters: 0, detractors: 0 }
    const p = rows.filter((f) => (f.nps_score as number) >= 9).length
    const d = rows.filter((f) => (f.nps_score as number) <= 6).length
    return { date: day, score: Math.round(((p - d) / rows.length) * 100), responses: rows.length, promoters: p, detractors: d }
  })

  // --- Best Feedback: every rating given (required + any optional) is 4 or 5 ---
  const bestRows = filtered
    .filter((f) => {
      const ratings = [f.food_rating, f.service_rating, f.ambiance_rating]
      if (f.hostess_rating != null) ratings.push(f.hostess_rating)
      if (f.cleanliness_rating != null) ratings.push(f.cleanliness_rating)
      if (f.value_rating != null) ratings.push(f.value_rating)
      if (f.wait_time_rating != null) ratings.push(f.wait_time_rating)
      return ratings.every((r) => r >= 4)
    })
  const bestFeedback = bestRows
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, BEST_LIMIT)
    .map((f) => ({
      id: f.id,
      branch: f.branch,
      outlet: f.outlet,
      foodRating: f.food_rating,
      serviceRating: f.service_rating,
      ambianceRating: f.ambiance_rating,
      hostessRating: f.hostess_rating,
      cleanlinessRating: f.cleanliness_rating,
      valueRating: f.value_rating,
      waitTimeRating: f.wait_time_rating,
      wifiRating: f.wifi_rating,
      npsScore: f.nps_score,
      comment: f.comment,
      servedBy: f.served_by,
      collectedBy: f.collected_by,
      guestName: f.guest_name,
      guestPhone: f.guest_phone,
      groupName: f.group_name,
      createdAt: f.created_at,
    }))

  const npsResponses = filtered.filter((f) => f.nps_score != null)
  const promoters = npsResponses.filter((f) => (f.nps_score as number) >= 9).length
  const passives = npsResponses.filter((f) => (f.nps_score as number) >= 7 && (f.nps_score as number) <= 8).length
  const detractors = npsResponses.filter((f) => (f.nps_score as number) <= 6).length
  const npsScore = npsResponses.length > 0 ? Math.round(((promoters - detractors) / npsResponses.length) * 100) : null

  // --- Staff leaderboard (based on who served the guest) ---
  // A guest can name several staff. Each named person gets the full response,
  // counted once, so staff are rated individually and never as a group.
  const { data: rosterRows } = await supabase.from('roster').select('name')
  const rosterNames = (rosterRows || []).map((r: { name: string }) => r.name)
  const staffGroups: Record<string, FeedbackRow[]> = {}
  filtered.forEach((f) => {
    canonicalise(staffOf(f), rosterNames).forEach((name) => {
      if (!staffGroups[name]) staffGroups[name] = []
      staffGroups[name].push(f)
    })
  })
  const avgOf = (rows: FeedbackRow[], get: (f: FeedbackRow) => number | null) =>
    average(rows.map(get).filter((v): v is number => v != null))
  const staffAverages = Object.entries(staffGroups)
    .map(([name, rows]) => ({
      name,
      avgOverall: average(rows.map(overallOf)),
      count: rows.length,
      avgFood: avgOf(rows, (f) => f.food_rating),
      avgService: avgOf(rows, (f) => f.service_rating),
      avgAmbiance: avgOf(rows, (f) => f.ambiance_rating),
      avgHostess: avgOf(rows, (f) => f.hostess_rating),
      avgBeverage: avgOf(rows, (f) => f.wait_time_rating),
      avgMenu: avgOf(rows, (f) => f.value_rating),
      avgCleanliness: avgOf(rows, (f) => f.cleanliness_rating),
      avgNps: avgOf(rows, (f) => f.nps_score),
    }))
  const staffLeaderboard = rankStaff(staffAverages)

  // --- Data collection volume (who logged in and ran the device) ---
  const collectionCounts: Record<string, number> = {}
  filtered.forEach((f) => {
    if (!f.collected_by) return
    collectionCounts[f.collected_by] = (collectionCounts[f.collected_by] || 0) + 1
  })
  const collectionVolume = Object.entries(collectionCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)

  // --- Needs attention (any low individual rating or low NPS) ---
  const cfg = await getSettings()
  const flaggedRows = filtered.filter((f) => isFlagged(f, cfg))
  const needsAttentionCount = flaggedRows.filter((f) => !f.resolved_at).length
  const toAttentionItem = (f: FeedbackRow) => ({
      id: f.id,
      branch: f.branch,
      outlet: f.outlet,
      foodRating: f.food_rating,
      serviceRating: f.service_rating,
      ambianceRating: f.ambiance_rating,
      hostessRating: f.hostess_rating,
      cleanlinessRating: f.cleanliness_rating,
      valueRating: f.value_rating,
      waitTimeRating: f.wait_time_rating,
      wifiRating: f.wifi_rating,
      npsScore: f.nps_score,
      comment: f.comment,
      servedBy: f.served_by,
      collectedBy: f.collected_by,
      guestName: f.guest_name,
      guestPhone: f.guest_phone,
      groupName: f.group_name,
      createdAt: f.created_at,
      resolvedAt: f.resolved_at,
      resolvedBy: f.resolved_by,
      resolutionNote: f.resolution_note,
      reasons: flagReasons(f, cfg),
    })
  const needsAttention = flaggedRows
    .filter((f) => !f.resolved_at)
    .slice(0, ATTENTION_LIMIT)
    .map(toAttentionItem)
  const resolvedAttention = flaggedRows
    .filter((f) => f.resolved_at)
    .sort((a, b) => (b.resolved_at || '').localeCompare(a.resolved_at || ''))
    .slice(0, ATTENTION_LIMIT)
    .map(toAttentionItem)

  // --- Comment themes (unhappy follows the Needs Attention rules) ---
  const themeCounts = countThemes(filtered, (f) => isFlagged(f, cfg))
  const placeNames: Record<string, string> = { cottages: 'Cottages', tuuti: 'Tuuti', ...OUTLET_LABELS }
  const commentThemes = {
    ...themeCounts,
    themes: themeCounts.themes.map((t) => ({
      ...t,
      latest: t.latest.map((f) => ({
        id: f.id,
        place: [f.branch, f.outlet].filter((v): v is string => !!v).map((v) => placeNames[v] || v).join(' · '),
        comment: f.comment as string,
        rating: Math.round(allCategoriesOverallOf(f) * 10) / 10,
        npsScore: f.nps_score,
        unhappy: isFlagged(f, cfg),
        createdAt: f.created_at,
      })),
    })),
  }

  // --- Guest contact list + repeat guest detection ---
  const guestRows = filtered.filter((f) => f.guest_name || f.guest_phone)
  const contactCounts: Record<string, number> = {}
  guestRows.forEach((f) => {
    if (!f.guest_phone) return
    const norm = contactKey(f.guest_phone)
    contactCounts[norm] = (contactCounts[norm] || 0) + 1
  })
  const guestList = guestRows.map((f) => ({
    name: f.guest_name,
    phone: f.guest_phone,
    branch: f.branch,
    outlet: f.outlet,
    createdAt: f.created_at,
    isRepeat: f.guest_phone ? contactCounts[contactKey(f.guest_phone)] > 1 : false,
    visits: f.guest_phone ? contactCounts[contactKey(f.guest_phone)] : 1,
  }))
  const repeatGuestCount = Object.values(contactCounts).filter((c) => c > 1).length

  // --- All-time grand average across ALL 7 rating categories, ignoring every filter ---
  const grandAverageOverall = {
    avg: average(all.map(allCategoriesOverallOf)),
    count: all.length,
  }
  const grandAverageByBranch = (['cottages', 'tuuti'] as const).map((branch) => {
    const rows = all.filter((f) => f.branch === branch)
    return { branch, ...areaAverages(rows), avg: average(rows.map(allCategoriesOverallOf)), count: rows.length }
  })
  const grandAverageByOutlet = OUTLETS.map((outlet) => {
    const rows = all.filter((f) => f.outlet === outlet)
    return { outlet, ...areaAverages(rows), avg: average(rows.map(allCategoriesOverallOf)), count: rows.length }
  }).filter((o) => o.count > 0)

  // --- Summary comparison lines (only when both sides have enough responses) ---
  const pooled = (rows: FeedbackRow[]) => {
    const v: number[] = []
    rows.forEach((f) => {
      v.push(f.food_rating, f.service_rating, f.ambiance_rating)
      if (f.hostess_rating != null) v.push(f.hostess_rating)
      if (f.cleanliness_rating != null) v.push(f.cleanliness_rating)
      if (f.value_rating != null) v.push(f.value_rating)
      if (f.wait_time_rating != null) v.push(f.wait_time_rating)
    })
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : 0
  }
  const splitLine = (key: string, aLabel: string, bLabel: string, a: FeedbackRow[], b: FeedbackRow[]) =>
    a.length >= COMPARE_MIN && b.length >= COMPARE_MIN
      ? [{ key, aLabel, bLabel, aAvg: pooled(a), bAvg: pooled(b), aCount: a.length, bCount: b.length }]
      : []
  // --- How guests heard about us, and how their feedback was collected ---
  const heardKeys = [...new Set(filtered.map((f) => f.how_heard).filter((v): v is string => !!v))]
  const howHeard = heardKeys
    .map((key) => channelRow(key, HOW_HEARD_LABELS[key] || key, filtered.filter((f) => f.how_heard === key), pooled))
    .sort((a, b) => b.count - a.count)
  // Anything not sent from the guest QR code was entered on a tablet.
  const collectionMethods = filtered.length
    ? [
        channelRow('qr', 'Guest QR', filtered.filter((f) => f.source === 'qr'), pooled),
        channelRow('tablet', 'Tablet', filtered.filter((f) => f.source !== 'qr'), pooled),
      ]
    : []
  const comparisonLines = [
    ...splitLine(
      'guest',
      'Repeat guests',
      'New guests',
      filtered.filter((f) => f.how_heard === 'repeat_guest'),
      filtered.filter((f) => f.how_heard !== 'repeat_guest')
    ),
    ...splitLine(
      'source',
      'Guest QR',
      'Tablet',
      filtered.filter((f) => f.source === 'qr'),
      filtered.filter((f) => f.source !== 'qr')
    ),
  ]

  const groupMap: Record<string, FeedbackRow[]> = {}
  filtered.forEach((f) => {
    if (!f.group_name) return
    if (!groupMap[f.group_name]) groupMap[f.group_name] = []
    groupMap[f.group_name].push(f)
  })
  const groupSummary = Object.entries(groupMap)
    .map(([name, rows]) => {
      const npsRows = rows.filter((r) => r.nps_score != null)
      const prom = npsRows.filter((r) => (r.nps_score as number) >= 9).length
      const det = npsRows.filter((r) => (r.nps_score as number) <= 6).length
      return {
        name,
        responses: rows.length,
        unhappy: rows.filter((r) => isFlagged(r, cfg)).length,
        avgOverall: average(rows.map(allCategoriesOverallOf)),
        nps: npsRows.length > 0 ? Math.round(((prom - det) / npsRows.length) * 100) : null,
      }
    })
    .sort((a, b) => b.responses - a.responses)
  const groupOptions = Array.from(
    new Set(all.filter(matchesBranch).map((f) => f.group_name).filter((g): g is string => !!g))
  ).sort()

  // --- Busy times: responses and average rating by day of the week and hour of the day (Nairobi) ---
  const WEEKDAYS: [number, string][] = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']]
  const byWeekday = WEEKDAYS.map(([n, label]) => {
    const rows = filtered.filter((f) => weekdayOf(f.created_at) === n)
    return { label, count: rows.length, avgOverall: rows.length ? average(rows.map(overallOf)) : null }
  })
  const byHour = Array.from({ length: 24 }, (_, h) => {
    const rows = filtered.filter((f) => hourOf(f.created_at) === h)
    return { hour: h, count: rows.length, avgOverall: rows.length ? average(rows.map(overallOf)) : null }
  })

  return NextResponse.json({
    starSpread: starSpread(filtered),
    npsDrivers: computeDrivers(filtered),
    byWeekday,
    byHour,
    comparisonLines,
    commentThemes,
    bestFeedback,
    bestFeedbackCount: bestRows.length,
    resolvedAttention,
    groupSummary,
    groupOptions,
    csat,
    npsTrend,
    grandAverageOverall,
    grandAverageByBranch,
    grandAverageByOutlet,
    totalCount,
    avgOverall,
    avgHostess,
    avgBeverage,
    avgWifi,
    avgFoodQuality,
    avgMenuVariety,
    avgService,
    avgGeneralAmbiance,
    avgAmbianceCleanliness,
    lowestCategory,
    branchComparison,
    outletComparison,
    trend,
    recentComments,
    nps: { score: npsScore, promoters, passives, detractors, responses: npsResponses.length },
    howHeard,
    collectionMethods,
    staffLeaderboard,
    collectionVolume,
    needsAttention,
    needsAttentionCount,
    guestList,
    repeatGuestCount,
  })
}
