import { readJson } from '@/lib/readJson'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { logActivity } from '@/lib/activity'
import { ROLE_GROUPS, cleanRosterName } from '@/lib/roster'

export async function GET() {
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('roster')
    .select('id, name, role_group, active')
    .eq('active', true)
    .order('role_group')
    .order('name')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const grouped = ROLE_GROUPS.map((group) => ({
    group,
    names: (data || []).filter((r) => r.role_group === group).map((r) => r.name),
  })).filter((g) => g.names.length > 0)

  return NextResponse.json({ roster: grouped, raw: data })
}

export async function POST(req: NextRequest) {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await readJson(req)
  const cleaned = cleanRosterName(body.name)
  if ('error' in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 })
  const roleGroup = body.roleGroup
  if (!(ROLE_GROUPS as readonly string[]).includes(roleGroup)) {
    return NextResponse.json({ error: 'Invalid role group' }, { status: 400 })
  }
  const name = cleaned.name

  const supabase = createServiceClient()
  const { data: current } = await supabase.from('roster').select('name')
  if ((current || []).some((r: { name: string }) => r.name.toLowerCase() === name.toLowerCase())) {
    return NextResponse.json({ error: 'Someone with this name is already on the roster' }, { status: 409 })
  }
  const { error } = await supabase.from('roster').insert({ name, role_group: roleGroup })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  await supabase.from('roster_log').insert({ name, role_group: roleGroup, action: 'added' })
  await logActivity(session, 'roster.add', name, { roleGroup })

  return NextResponse.json({ success: true })
}
