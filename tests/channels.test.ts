import { test } from 'node:test'
import assert from 'node:assert/strict'
import { channelRow, lowestChannel } from '@/lib/channels'

const guests = (...scores: (number | null)[]) => scores.map((nps_score) => ({ nps_score }))
const four = () => 4

test('a group gets its count, average and NPS', () => {
  const row = channelRow('qr', 'Guest QR', guests(10, 9, 8, 3, 10), four)
  assert.deepEqual(row, { key: 'qr', label: 'Guest QR', count: 5, avg: 4, nps: 40 })
})

test('small groups are counted but not scored', () => {
  const row = channelRow('qr', 'Guest QR', guests(10, 10, 10, 10), four)
  assert.equal(row.count, 4)
  assert.equal(row.avg, null)
  assert.equal(row.nps, null)
  assert.equal(channelRow('qr', 'Guest QR', guests(10, 10, null, null, null), four).nps, null)
})

test('the lowest group is flagged only when one is clearly lowest', () => {
  const row = (key: string, avg: number | null) => ({ key, label: key, count: 9, avg, nps: null })
  assert.equal(lowestChannel([row('a', 4.5), row('b', 3.9), row('c', null)]), 'b')
  assert.equal(lowestChannel([row('a', 4), row('b', 4)]), null)
  assert.equal(lowestChannel([row('a', 4), row('b', null)]), null)
})
