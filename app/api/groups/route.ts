import { readJson } from '@/lib/readJson'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { logActivity } from '@/lib/activity'
import { isBranch } from '@/lib/venues'

async function requireManager() {
  const session = await getSession()
  if (!session || session.role !== 'manager') return null
  return session
}

export async function GET() {
  if (!(await requireManager())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('event_groups')
    .select('id, name, branch, active, created_at')
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: 'Could not load groups' }, { status: 500 })
  return NextResponse.json({ groups: data || [] })
}

export async function POST(req: Request) {
  const session = await requireManager()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await readJson(req)
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ').slice(0, 100) : ''
  if (!name) return NextResponse.json({ error: 'Please enter a group name' }, { status: 400 })
  const branch = body.branch
  if (!isBranch(branch)) return NextResponse.json({ error: 'Please choose a branch' }, { status: 400 })

  const supabase = createServiceClient()
  const { error } = await supabase.from('event_groups').insert({ name, branch })
  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'This group already exists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })
  }
  await logActivity(session, 'group.add', name, { branch })
  return NextResponse.json({ success: true })
}
