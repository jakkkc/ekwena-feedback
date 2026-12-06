import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { fetchAll } from '@/lib/fetchAll'

export async function GET() {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createServiceClient()
  const cols =
    'id, branch, outlet, source, bill_number, group_name, food_rating, service_rating, ambiance_rating, hostess_rating, cleanliness_rating, value_rating, wait_time_rating, wifi_rating, nps_score, how_heard, how_heard_other, served_by, collected_by, comment, guest_name, guest_phone, created_at, resolved_at, resolved_by, resolution_note'
  const load = (select: string) =>
    fetchAll<Record<string, unknown>>((from, to) =>
      supabase
        .from('feedback')
        .select(select)
        .order('created_at', { ascending: false })
        .order('id')
        .range(from, to) as never
    )
  let { data, error } = await load(cols + ', served_by_list')
  // Before the served_by_list column exists, fall back to the joined text.
  if (error) ({ data, error } = await load(cols))

  if (error) {
    return NextResponse.json({ error: 'Could not load feedback' }, { status: 500 })
  }
  return NextResponse.json({ rows: data })
}
