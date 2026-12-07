import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isFlagged, type AttentionRules } from '@/lib/attention'
import { effectiveBillLimit } from '@/lib/billLimit'
import { contactKey } from '@/lib/contact'
import { cleanRosterName } from '@/lib/roster'

const rules: AttentionRules = {
  attention_rating_max: 2,
  attention_nps_enabled: true,
  attention_nps_max: 6,
  attention_categories: ['food', 'service', 'wifi'],
}
const fine = { food_rating: 5, service_rating: 4, ambiance_rating: 1, wifi_rating: null, nps_score: 9 }

test('needs attention follows the chosen areas and thresholds', () => {
  assert.equal(isFlagged(fine, rules), false) // ambiance is not a chosen area
  assert.equal(isFlagged({ ...fine, service_rating: 2 }, rules), true)
  assert.equal(isFlagged({ ...fine, service_rating: 3 }, rules), false)
  assert.equal(isFlagged({ ...fine, wifi_rating: 1 }, rules), true)
  assert.equal(isFlagged({ ...fine, nps_score: 6 }, rules), true)
  assert.equal(isFlagged({ ...fine, nps_score: 6 }, { ...rules, attention_nps_enabled: false }), false)
})

test('the bill limit follows the setting but never passes 7', () => {
  assert.equal(effectiveBillLimit({ max_responses_per_bill: 3 }), 3)
  assert.equal(effectiveBillLimit({ max_responses_per_bill: 20 }), 7)
  assert.equal(effectiveBillLimit({ max_responses_per_bill: 0 }), 1)
})

test('one guest is recognised however they write their number', () => {
  const same = ['0712 345 678', '+254 712-345-678', '254712345678', '712345678', '00254712345678', '(0712)345678']
  assert.deepEqual([...new Set(same.map(contactKey))], ['254712345678'])
  assert.equal(contactKey(' Anna@Mail.com '), contactKey('anna@mail.com'))
  assert.equal(contactKey('+44 7911 123456'), '447911123456')
  assert.notEqual(contactKey('0712345678'), contactKey('0712345679'))
})

test('roster names are tidied, and commas are refused', () => {
  assert.deepEqual(cleanRosterName('  Anna   Wanjiru '), { name: 'Anna Wanjiru' })
  for (const bad of ['', '   ', 'Anna, Brian', 'x'.repeat(101), 42]) {
    assert.ok('error' in cleanRosterName(bad), String(bad))
  }
})
