import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'

const CATEGORIES = ['staff', 'feedback', 'settings', 'roster', 'group']
const DATE = /^\d{4}-\d{2}-\d{2}$/

export async function GET(req: Request) {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const category = url.searchParams.get('category') || ''
  const from = url.searchParams.get('from') || ''
  const to = url.searchParams.get('to') || ''
  const asked = parseInt(url.searchParams.get('limit') || '100', 10)
  const limit = Math.min(Math.max(Number.isFinite(asked) ? asked : 100, 1), 500)

  const supabase = createServiceClient()
  let q = supabase
    .from('activity_log')
    .select('id, created_at, actor_name, action, target, details')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (CATEGORIES.includes(category)) q = q.like('action', `${category}.%`)
  if (DATE.test(from)) q = q.gte('created_at', `${from}T00:00:00+03:00`)
  if (DATE.test(to)) q = q.lte('created_at', `${to}T23:59:59.999+03:00`)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: 'Could not load activity.' }, { status: 500 })
  return NextResponse.json({ rows: data || [] })
}
