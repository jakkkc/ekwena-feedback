import { test } from 'node:test'
import assert from 'node:assert/strict'
import { areaAverages, mostLowRatings, rankStaff, starSpread } from '@/lib/areaStats'
import { computeDrivers, driverSummary } from '@/lib/drivers'
import { MAX_AREAS, SERIES, seriesColor, toggleArea } from '@/lib/palette'
import { addDays } from '@/lib/time'
import {
  autoGranularity, npsPoints, previousCounts, previousNps, previousOverall, ratingPoints, type TrendDay,
} from '@/lib/trend'

const noAreas = (): TrendDay['areas'] => ({
  food: [0, 0], service: [0, 0], ambiance: [0, 0], hostess: [0, 0],
  beverage: [0, 0], menu: [0, 0], cleanliness: [0, 0], wifi: [0, 0],
})

// Nine days from 25 January: one response a day, except day 3 which has nine rated 5.
const days: TrendDay[] = Array.from({ length: 9 }, (_, i) => {
  const count = i === 2 ? 9 : 1
  const rating = i === 2 ? 5 : 3
  return { date: addDays('2026-01-25', i), count, overallSum: count * rating, areas: { ...noAreas(), food: [count * rating, count] } }
})

test('the grouping suits the length of the range', () => {
  assert.equal(autoGranularity(31), 'day')
  assert.equal(autoGranularity(32), 'week')
  assert.equal(autoGranularity(181), 'month')
})

test('weekly averages are weighted by the number of ratings', () => {
  const [first, second] = ratingPoints(days, 'week')
  assert.equal(first.count, 15)
  assert.equal(first.overall, 4.2) // (6 x 3 + 9 x 5) / 15, not the average of the daily averages
  assert.equal(first.food, 4.2)
  assert.equal(first.wifi, null) // nobody rated it: a gap, not zero
  assert.equal(second.count, 2)
  assert.deepEqual(ratingPoints(days, 'month').map((p) => p.label), ['Jan 2026', 'Feb 2026'])
})

test('previous-period lines line up by position, and are left off for months', () => {
  assert.deepEqual(previousOverall(days, 'week'), [4.2, 3])
  assert.deepEqual(previousCounts(days, 'week'), [15, 2])
  assert.equal(previousOverall(days, 'month'), null)
  assert.equal(previousCounts(undefined, 'day'), null)
  const nps = [
    { date: '2026-01-01', promoters: 3, detractors: 0, responses: 3 },
    { date: '2026-01-02', promoters: 0, detractors: 1, responses: 1 },
    { date: '2026-01-03', promoters: 0, detractors: 0, responses: 0 },
  ]
  assert.deepEqual(npsPoints(nps, 'day').map((p) => p.score), [100, -100, null])
  assert.deepEqual(previousNps(nps, 'week'), [50])
})

test('area averages and star counts ignore unanswered ratings', () => {
  const rows = [
    { food_rating: 5, service_rating: 1, wifi_rating: null },
    { food_rating: 4, service_rating: 2 },
  ]
  assert.equal(areaAverages(rows).food, 4.5)
  assert.equal(areaAverages(rows).wifi, null)
  const spread = Object.fromEntries(starSpread(rows).map((r) => [r.key, r.stars]))
  assert.deepEqual(spread.food, [0, 0, 0, 1, 1])
  assert.deepEqual(spread.service, [1, 1, 0, 0, 0])
  assert.deepEqual(spread.wifi, [0, 0, 0, 0, 0])
})

test('the area with the most low ratings is named, but not on a handful of ratings', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    food_rating: i < 2 ? 1 : 5, // 20% low
    service_rating: i < 3 ? 2 : 4, // 30% low
    wifi_rating: i < 9 ? 1 : null, // all low, but only 9 ratings
  }))
  assert.deepEqual(mostLowRatings(starSpread(rows)), { label: 'Service', percent: 30 })
  assert.equal(mostLowRatings(starSpread([])), null)
})

test('only staff with 5 or more ratings are ranked', () => {
  const order = rankStaff([
    { name: 'one', avgOverall: 5, count: 1 },
    { name: 'many', avgOverall: 4.8, count: 50 },
    { name: 'five', avgOverall: 4.9, count: 5 },
    { name: 'four', avgOverall: 4, count: 4 },
  ])
  assert.deepEqual(order.map((s) => [s.name, s.ranked]), [['five', true], ['many', true], ['one', false], ['four', false]])
})

test('NPS drivers pick out the weak area that matters', () => {
  const rows = Array.from({ length: 40 }, (_, i) => {
    const mood = i % 4
    return {
      nps_score: [3, 7, 9, 10][mood],
      wifi_rating: [1, 3, 4, 5][mood], // weak, and moves with NPS
      food_rating: [4, 5, 5, 5][mood], // strong, and moves with NPS
      service_rating: 3 + (Math.floor(i / 4) % 3), // unrelated to NPS
    }
  })
  const { paired, drivers } = computeDrivers(rows)
  assert.equal(paired, 40)
  assert.deepEqual(drivers?.map((d) => [d.key, d.tag]), [['wifi', 'fix'], ['food', 'strength'], ['service', 'lower']])
  assert.match(driverSummary(drivers!), /^Wifi matters most.*weakest area/)
})

test('NPS drivers wait for at least 30 responses', () => {
  const rows = Array.from({ length: 29 }, () => ({ nps_score: 9, food_rating: 5 }))
  assert.deepEqual(computeDrivers(rows), { paired: 29, drivers: null })
})

test('area chips keep one on, allow four, and colour by the order switched on', () => {
  assert.equal(MAX_AREAS, 4)
  assert.deepEqual(toggleArea(['a'], 'a'), ['a'])
  assert.deepEqual(toggleArea(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(toggleArea(['a', 'b'], 'a'), ['b'])
  assert.deepEqual(toggleArea(['a', 'b', 'c', 'd'], 'e'), ['a', 'b', 'c', 'd'])
  assert.equal(seriesColor(['x', 'y'], 'y'), SERIES[1])
})
