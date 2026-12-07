import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countThemes, highlight, themeReport, themesOf, THEME_SHOW } from '@/lib/themes'

test('comments are matched to themes by the start of a word', () => {
  assert.deepEqual(themesOf('The waiter was friendly but we waited long'), ['service', 'waiting'])
  assert.deepEqual(themesOf('Chakula kitamu, usafi mzuri'), ['food', 'cleanliness'])
  assert.deepEqual(themesOf('Great Wi Fi and WIFI'), ['wifi'])
  assert.deepEqual(themesOf('Our team enjoyed the barbecue'), []) // not "tea" or "bar"
  assert.deepEqual(highlight('Cleaning was poor', 'cleanliness'), [
    { text: 'Cleaning', hit: true },
    { text: ' was poor', hit: false },
  ])
})

test('themes are counted, split by the guest scores and ordered unhappiest first', () => {
  const rows = [
    ...Array.from({ length: 7 }, () => ({ comment: 'Lovely food', bad: false })),
    { comment: 'Slow service', bad: true },
    { comment: 'Nothing to add', bad: false },
    { comment: '  ', bad: true },
  ]
  const result = countThemes(rows, (r) => r.bad)
  assert.equal(result.withComments, 9)
  assert.equal(result.matched, 8)
  const food = result.themes.find((t) => t.key === 'food')!
  assert.equal(food.mentions, 7)
  assert.equal(food.latest.length, THEME_SHOW)

  const before = countThemes([{ comment: 'wifi down', bad: true }], (r) => r.bad).themes
  const report = themeReport(result, before)
  assert.deepEqual(report.rows.map((t) => [t.key, t.mentions, t.before]), [
    ['service', 1, 0], ['waiting', 1, 0], ['food', 7, 0], ['wifi', 0, 1],
  ])
  assert.equal(
    report.summary,
    'Most complained about: Service (unhappy: 1 guest, 0 mentions in the period before). ' +
      'Most praised: Food (happy: 7 guests). 8 of 9 comments matched a theme.'
  )
})
