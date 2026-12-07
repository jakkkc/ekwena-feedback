import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { fetchAll } from '@/lib/fetchAll'
import { readJson } from '@/lib/readJson'
import { enqueue, flushQueue, getQueue, sendPayload, submitOrQueue } from '@/lib/offlineQueue'

test('every row is loaded past the 1000-row page limit', async () => {
  const all = Array.from({ length: 2500 }, (_, i) => i)
  const res = await fetchAll<number>(async (from, to) => ({ data: all.slice(from, to + 1), error: null }))
  assert.equal(res.data.length, 2500)
  assert.equal(res.data[2499], 2499)
})

test('a failed page reports the error instead of partial numbers', async () => {
  const res = await fetchAll<number>(async (from) =>
    from === 0 ? { data: new Array(1000).fill(1), error: null } : { data: null, error: { message: 'boom' } }
  )
  assert.deepEqual(res, { data: [], error: { message: 'boom' } })
})

test('broken or odd JSON becomes an empty object', async () => {
  const read = (body: string) => readJson(new Request('http://test.local', { method: 'POST', body }))
  for (const bad of ['{bad', 'null', '[1]', '"x"', '5']) assert.deepEqual(await read(bad), {}, bad)
  assert.deepEqual(await read('{"a":1}'), { a: 1 })
})

// The tablet's storage and network, faked.
const store = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  },
  window: new EventTarget(),
})
let reply: () => Response = () => new Response('{}')
let sentBodies: Record<string, unknown>[] = []
globalThis.fetch = async (_url, init) => {
  sentBodies.push(JSON.parse(String(init?.body)))
  return reply()
}
const offline = () => {
  throw new TypeError('no network')
}
const status = (code: number, body = {}) => () => new Response(JSON.stringify(body), { status: code })

beforeEach(() => {
  store.clear()
  sentBodies = []
})

test('server replies are sorted into sent, log in again, retry later or needs fixing', async () => {
  reply = status(200)
  assert.equal((await sendPayload('id-1', {})).result, 'sent')
  reply = status(401)
  assert.equal((await sendPayload('id-1', {})).result, 'auth')
  reply = status(500)
  assert.equal((await sendPayload('id-1', {})).result, 'offline')
  reply = offline
  assert.equal((await sendPayload('id-1', {})).result, 'offline')
  reply = status(409, { error: 'Bill is full' })
  assert.deepEqual(await sendPayload('id-1', {}), { result: 'conflict', error: 'Bill is full' })
})

test('an offline response is kept, then sent with the same id and the time it was answered', async () => {
  reply = offline
  assert.equal((await submitOrQueue('tablet', { bill_number: '12' })).result, 'queued')
  assert.equal(getQueue('tablet').length, 1)
  assert.equal(sentBodies[0].captured_at, undefined) // a live send uses the server's clock

  reply = status(200)
  assert.deepEqual(await flushQueue('tablet'), { sent: 1, auth: false })
  assert.equal(getQueue('tablet').length, 0)
  assert.equal(sentBodies[1].submission_id, sentBodies[0].submission_id)
  assert.equal(typeof sentBodies[1].captured_at, 'string')
})

test('a rejected response stays on the tablet to be fixed', async () => {
  enqueue('id-2', 'tablet', { bill_number: '12' })
  reply = status(409, { error: 'This bill number has already been used.' })
  await flushQueue('tablet')
  assert.equal(getQueue('tablet')[0].status, 'conflict')
  assert.match(getQueue('tablet')[0].error!, /already been used/)
})
