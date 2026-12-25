import { test } from 'node:test'
import assert from 'node:assert/strict'
import { easterSunday, occasionOn, OCCASIONS } from '@/lib/occasions'
import { addDays } from '@/lib/time'

const on = (day: string) => occasionOn(day)?.key ?? null

test('the days that move land correctly', () => {
  assert.equal(easterSunday(2026), '2026-04-05')
  assert.equal(easterSunday(2027), '2027-03-28')
  assert.equal(on('2027-03-26'), 'easter')
  assert.equal(on('2027-03-29'), 'easter')
  assert.equal(on('2027-03-30'), null)
  assert.equal(on('2027-05-08'), 'mothersday')
  assert.equal(on('2027-05-09'), 'mothersday')
  assert.equal(on('2027-05-10'), null)
  assert.equal(on('2027-06-20'), 'fathersday')
})

test('the fixed days start and stop on time', () => {
  assert.equal(on('2026-12-17'), null)
  assert.equal(on('2026-12-18'), 'christmas')
  assert.equal(on('2026-12-26'), 'christmas')
  assert.equal(on('2026-12-27'), null)
  assert.equal(on('2026-12-30'), null)
  assert.equal(on('2026-12-31'), 'newyear')
  assert.equal(on('2027-01-02'), 'newyear')
  assert.equal(on('2027-01-03'), null)
  assert.equal(on('2027-02-14'), 'valentine')
  assert.equal(on('2027-06-01'), 'madaraka')
  assert.equal(on('2027-10-20'), 'mashujaa')
  assert.equal(on('2027-12-12'), 'jamhuri')
})

test('no two occasions share a day', () => {
  for (let day = '2026-01-01'; day < '2036-01-01'; day = addDays(day, 1)) {
    const year = Number(day.slice(0, 4))
    const hits = OCCASIONS.filter((o) => [year, year + 1].some((y) => day >= o.days(y)[0] && day <= o.days(y)[1]))
    assert.ok(hits.length <= 1, `${day}: ${hits.map((o) => o.key).join(', ')}`)
  }
})
