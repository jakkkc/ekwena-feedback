import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { areaAverages, starSpread } from '@/lib/areaStats'
import { computeDrivers } from '@/lib/drivers'
import { buildReport, periodText, type ReportStats } from '@/lib/report'
import { countThemes } from '@/lib/themes'
import { addDays } from '@/lib/time'

// Made-up feedback, enough to fill every part of the report.
function sample(shift: number): ReportStats {
  const comments = ['Lovely food and friendly staff 😀', 'We waited too long for the drinks', '', 'Toilets were not clean', 'Great music, great garden ★']
  const rows = Array.from({ length: 60 + shift * 7 }, (_, i) => {
    const r = (k: number) => 1 + ((i * k + shift) % 5 > 0 ? 3 + ((i * k) % 2) : (i % 3))
    return {
      food_rating: r(3), service_rating: r(7), ambiance_rating: r(11), hostess_rating: r(13),
      cleanliness_rating: r(17), value_rating: r(19), wait_time_rating: r(23), wifi_rating: i % 2 ? r(29) : null,
      nps_score: i % 5 === 0 ? 4 : 8 + (i % 3), comment: comments[i % comments.length],
    }
  })
  const days = Array.from({ length: 7 }, (_, d) => addDays('2026-12-01', d))
  const themes = countThemes(rows, (r) => r.nps_score <= 6)
  const listed = { branch: 'cottages', outlet: 'duma_bar', createdAt: '2026-12-06T10:00:00Z' }
  return {
    totalCount: rows.length,
    avgOverall: 4.3 - shift / 10,
    nps: { score: 52 - shift * 5, promoters: 40, passives: 12, detractors: 8, responses: 60 },
    csat: { percent: 86.5 - shift, satisfiedCount: 350, totalRatings: 405 },
    repeatGuestCount: 5,
    needsAttentionCount: 14,
    lowestCategory: { label: 'Beverage Quality', value: 3.9 },
    starSpread: starSpread(rows),
    trend: days.map((date, d) => ({
      date, count: 5 + ((d * 3 + shift) % 8), overallSum: (5 + ((d * 3 + shift) % 8)) * (3.9 + (d % 3) / 4),
      areas: Object.fromEntries(['food', 'service', 'ambiance', 'hostess', 'beverage', 'menu', 'cleanliness', 'wifi'].map((k) => [k, [20, 5]])) as ReportStats['trend'][number]['areas'],
    })),
    npsTrend: days.map((date, d) => ({ date, responses: 10, promoters: 4 + (d % 4), detractors: (d + shift) % 3 })),
    npsDrivers: computeDrivers(rows),
    howHeard: [{ label: 'Online', count: 20 }, { label: 'Referral', count: 31 }, { label: 'Repeat Guest', count: 9 }],
    byWeekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => ({ label, count: 4 + ((i * 5) % 13) })),
    byHour: Array.from({ length: 24 }, (_, hour) => ({ hour, count: hour === 13 ? 20 : 1 })),
    branchComparison: [{ branch: 'cottages', count: 40, ...areaAverages(rows) }, { branch: 'tuuti', count: 20, ...areaAverages(rows.slice(0, 20)) }],
    outletComparison: [{ outlet: 'duma_bar', count: 25, ...areaAverages(rows.slice(5, 30)) }, { outlet: 'eswara_conference_hall', count: 9, ...areaAverages(rows.slice(1, 10)) }],
    grandAverageOverall: { avg: 4.4, count: 900 },
    staffLeaderboard: Array.from({ length: 11 }, (_, i) => ({ name: `Staff Member ${i + 1}`, ranked: i < 7, count: i < 7 ? 20 - i : 2, avgOverall: (49 - i) / 10, avgFood: 4.5, avgService: 4.6, avgAmbiance: 4.4 })),
    collectionVolume: [{ name: 'Guest (QR)', count: 25 }, { name: 'Anna', count: 20 }, { name: 'Brian', count: 15 }],
    groupSummary: [{ name: 'Safari Rally Team', responses: 18, avgOverall: 4.6, nps: 61 }],
    commentThemes: themes,
    needsAttention: Array.from({ length: 8 }, (_, i) => ({ ...listed, comment: i % 2 ? 'The soup arrived cold and nobody came back to our table. '.repeat(3) : null, reasons: ['Service: 2 stars', 'Recommend score: 4 out of 10'] })),
    bestFeedback: [{ ...listed, comment: 'Best nyama choma we have had 👍🏽' }, { ...listed, outlet: null, comment: 'Asante sana, tutarudi' }],
  }
}

function make(stats: ReportStats, previous: ReportStats | null) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const logo = 'data:image/png;base64,' + readFileSync('public/logo.png').toString('base64')
  buildReport(doc, autoTable, {
    stats, previous, granularity: 'day', scope: 'All Branches · All Outlets',
    period: periodText('2026-12-01', '2026-12-07'), generated: '8 Dec 2026', logo,
  })
  return doc
}

test('the report prints every result, with no calculation notes and nothing unreadable', () => {
  const doc = make(sample(0), sample(1))
  const out = doc.output()
  assert.ok(doc.getNumberOfPages() >= 3 && doc.getNumberOfPages() <= 6, String(doc.getNumberOfPages()))
  for (const heading of ['Ratings by area', 'Spread of stars', 'Rating trend', 'Branches and outlets', 'Staff', 'What guests write about', 'Needs attention']) {
    assert.ok(out.includes(`(${heading})`), heading)
  }
  assert.ok(!out.includes('How these numbers') && !out.includes('How it'), 'no explanations of the sums')
  assert.ok(!out.includes('(\u0000'), 'no text the font cannot draw')
  if (process.env.SAMPLE_PDF) writeFileSync(process.env.SAMPLE_PDF, Buffer.from(doc.output('arraybuffer')))
})

test('a period with no feedback makes a one-page report', () => {
  const doc = make({ ...sample(0), totalCount: 0 }, null)
  assert.equal(doc.getNumberOfPages(), 1)
})

test('the period is written out in words', () => {
  assert.equal(periodText('', ''), 'All time')
  assert.equal(periodText('2026-12-01', ''), '1 Dec 2026 to today')
})
