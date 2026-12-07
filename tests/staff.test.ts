import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SupabaseClient } from '@supabase/supabase-js'
import { canonicalise, splitStaff, staffOf } from '@/lib/staffNames'
import { insertFeedback, resolveStaff } from '@/lib/feedbackInsert'

// Stands in for supabase.from('roster').select('name').eq('active', true)
const withRoster = (names: string[]) =>
  ({
    from: () => ({ select: () => ({ eq: async () => ({ data: names.map((name) => ({ name })) }) }) }),
  }) as unknown as SupabaseClient

test('staff named together are separated and each counted once', () => {
  assert.deepEqual(splitStaff('Anna,  Brian , anna,'), ['Anna', 'Brian'])
  assert.deepEqual(staffOf({ served_by: 'Anna, Brian', served_by_list: ['Cate'] }), ['Cate'])
  assert.deepEqual(staffOf({ served_by: 'Anna, Brian', served_by_list: [] }), ['Anna', 'Brian'])
  assert.deepEqual(staffOf({ served_by: null }), [])
})

test('the roster spelling is used when a name matches', () => {
  assert.deepEqual(canonicalise(['anna  wanjiru', 'Zed'], ['Anna Wanjiru']), ['Anna Wanjiru', 'Zed'])
})

test('guests can only credit people on the roster', async () => {
  const db = withRoster(['Anna Wanjiru', 'Brian'])
  assert.deepEqual(await resolveStaff(db, ['anna wanjiru', 'Made Up', 'BRIAN'], null, { rosterOnly: true }), {
    served_by: 'Anna Wanjiru, Brian',
    served_by_list: ['Anna Wanjiru', 'Brian'],
  })
  assert.deepEqual(await resolveStaff(db, ['Made Up'], null, { rosterOnly: true }), {
    served_by: null,
    served_by_list: [],
  })
  // waiter submissions keep what was entered
  assert.deepEqual((await resolveStaff(db, undefined, 'Made Up')).served_by_list, ['Made Up'])
})

function fakeInsert(results: ({ code: string } | null)[]) {
  const rows: Record<string, unknown>[] = []
  const db = {
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        rows.push(row)
        return { error: results[rows.length - 1] ?? null }
      },
    }),
  } as unknown as SupabaseClient
  return { db, rows }
}

test('feedback is still saved before the served_by_list column exists', async () => {
  const { db, rows } = fakeInsert([{ code: 'PGRST204' }])
  const res = await insertFeedback(db, { served_by: 'Anna', served_by_list: ['Anna'] })
  assert.equal(res.error, null)
  assert.deepEqual(rows[1], { served_by: 'Anna' })
})

test('other insert errors are not retried', async () => {
  const { db, rows } = fakeInsert([{ code: '23505' }])
  const res = await insertFeedback(db, { served_by_list: [] })
  assert.equal(res.error?.code, '23505')
  assert.equal(rows.length, 1)
})
