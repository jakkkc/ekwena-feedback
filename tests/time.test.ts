import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addDays, dayLabel, dayOf, daysBetween, endOfDay, hourOf, isDay, lastOfPreviousMonth,
  sanitizeCapturedAt, startOfDay, weekdayOf,
} from '@/lib/time'

test('a response just after midnight in Nairobi counts on the new day', () => {
  const at = '2026-03-09T22:30:00Z' // 01:30 on 10 March in Nairobi
  assert.equal(dayOf(at), '2026-03-10')
  assert.equal(hourOf(at), 1)
  assert.equal(weekdayOf(at), 2) // Tuesday
})

test('a day starts and ends on Nairobi midnight', () => {
  assert.equal(startOfDay('2026-03-10').toISOString(), '2026-03-09T21:00:00.000Z')
  assert.equal(endOfDay('2026-03-10').toISOString(), '2026-03-10T20:59:59.999Z')
})

test('calendar-day arithmetic crosses months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(daysBetween('2026-02-27', '2026-03-02'), 3)
  assert.equal(lastOfPreviousMonth('2026-03-15'), '2026-02-28')
  assert.equal(dayLabel('2026-12-06'), 'Dec 6')
})

test('only real YYYY-MM-DD days are accepted', () => {
  assert.equal(isDay('2026-12-06'), true)
  for (const bad of ['6/12/2026', '2026-13-01', '', null, 20261206]) assert.equal(isDay(bad), false, String(bad))
})

test('the offline capture time is only trusted when it is sane', () => {
  const now = Date.parse('2026-12-06T12:00:00Z')
  assert.equal(sanitizeCapturedAt('2026-12-05T09:00:00Z', now), '2026-12-05T09:00:00.000Z')
  // a slightly fast tablet clock is capped at "now"
  assert.equal(sanitizeCapturedAt('2026-12-06T12:02:00Z', now), '2026-12-06T12:00:00.000Z')
  assert.equal(sanitizeCapturedAt('2026-12-06T13:00:00Z', now), null) // future
  assert.equal(sanitizeCapturedAt('2026-10-01T00:00:00Z', now), null) // over 30 days old
  assert.equal(sanitizeCapturedAt('yesterday', now), null)
  assert.equal(sanitizeCapturedAt(undefined, now), null)
})
