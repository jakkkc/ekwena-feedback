import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flagReasons } from '@/lib/attention'
import { areaTip, attentionTip, compareTip, npsTrendTip, placeTip, volumeTip } from '@/lib/tips'
import { npsPoints } from '@/lib/trend'

test('an NPS point says what it is made of and how it moved', () => {
  const [point] = npsPoints(
    [
      { date: '2026-12-01', promoters: 5, detractors: 1, responses: 8 },
      { date: '2026-12-02', promoters: 1, detractors: 0, responses: 2 },
    ],
    'week'
  )
  const tip = npsTrendTip({ ...point, previous: 45 })
  assert.deepEqual(tip.rows?.map((r) => [r.label, r.value]), [
    ['NPS', '50'], ['Promoters', 6], ['Passives', 3], ['Detractors', 1], ['Previous period', 45],
  ])
  assert.equal(tip.note, 'More guests would recommend you than not. 5 higher than the same point before.')
})

test('area, volume and place cards handle empty and ordinary numbers', () => {
  assert.equal(areaTip('Wifi', 0, [0, 0, 0, 0, 0]).note, 'Nobody rated this in the chosen period.')
  assert.equal(areaTip('Food', 4.2, [1, 0, 1, 3, 5]).note, '1 rating was low. Tap to read them.')
  assert.equal(volumeTip({ label: 'Mon', count: 3, previousCount: 5 }).note, '2 fewer than the same point before.')
  const place = placeTip('Tuuti', 1, { food: 3, service: 5, wifi: null })
  assert.equal(place.title, 'Tuuti · 1 response')
  assert.deepEqual(place.rows?.map((r) => r.label), ['Service', 'Food'])
  assert.equal(place.note, 'Strongest: Service. Weakest: Food.')
})

test('a flagged response lists only what the rules count', () => {
  const rules = {
    attention_rating_max: 2,
    attention_nps_enabled: true,
    attention_nps_max: 6,
    attention_categories: ['food', 'service'],
  }
  const row = { food_rating: 5, service_rating: 1, ambiance_rating: 1, nps_score: 4 }
  assert.deepEqual(flagReasons(row, rules), ['Service: 1 star', 'Recommend score: 4 out of 10'])
  assert.equal(attentionTip(flagReasons(row, rules)).rows?.length, 2)
})

test('compare says which side is better, including when lower is better', () => {
  const line = { label: 'Needs attention (open)', a: 5, b: 2, better: 'low' as const }
  assert.equal(compareTip(line, 'May', 'April').note, 'April does better here, by 3.')
  assert.equal(compareTip({ ...line, b: null }, 'May', 'April').note, 'One side has nothing to compare.')
})
