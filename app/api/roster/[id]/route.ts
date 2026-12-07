import { readJson } from '@/lib/readJson'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { logActivity } from '@/lib/activity'
import { ROLE_GROUPS, cleanRosterName } from '@/lib/roster'

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const supabase = createServiceClient()

  const { data: existing } = await supabase
    .from('roster')
    .select('name, role_group')
    .eq('id', id)
    .maybeSingle()

  const { error } = await supabase.from('roster').delete().eq('id', id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (existing) {
    await supabase
      .from('roster_log')
      .insert({ name: existing.name, role_group: existing.role_group, action: 'removed' })
    await logActivity(session, 'roster.remove', existing.name, { roleGroup: existing.role_group })
  }

  return NextResponse.json({ success: true })
}

// Rename and/or move to another group: PATCH { name?, roleGroup? }
// A rename also updates every past response that names the person, so their history stays with them.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session || session.role !== 'manager') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = await readJson(req)
  const supabase = createServiceClient()

  const { data: existing } = await supabase.from('roster').select('name, role_group').eq('id', id).maybeSingle()
  if (!existing) return NextResponse.json({ error: 'Staff member not found' }, { status: 404 })

  let newName = existing.name as string
  if (body.name !== undefined) {
    const cleaned = cleanRosterName(body.name)
    if ('error' in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 })
    newName = cleaned.name
  }
  let newGroup = existing.role_group as string
  if (body.roleGroup !== undefined) {
    if (!(ROLE_GROUPS as readonly string[]).includes(body.roleGroup)) {
      return NextResponse.json({ error: 'Invalid role group' }, { status: 400 })
    }
    newGroup = body.roleGroup
  }

  const renamed = newName !== existing.name
  const moved = newGroup !== existing.role_group
  if (!renamed && !moved) return NextResponse.json({ success: true })

  if (renamed) {
    const { data: everyone } = await supabase.from('roster').select('id, name')
    const clash = (everyone || []).some(
      (r: { id: string; name: string }) => r.id !== id && r.name.toLowerCase() === newName.toLowerCase()
    )
    if (clash) return NextResponse.json({ error: 'Someone with this name is already on the roster' }, { status: 409 })
  }

  const { error: updateError } = await supabase
    .from('roster')
    .update({ name: newName, role_group: newGroup })
    .eq('id', id)
  if (updateError) return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })

  if (renamed) {
    const { error: historyError } = await supabase.rpc('rename_staff', { old_name: existing.name, new_name: newName })
    if (historyError) {
      // Put the roster back so the name and the past responses never disagree.
      await supabase.from('roster').update({ name: existing.name, role_group: existing.role_group }).eq('id', id)
      const missing = historyError.code === 'PGRST202' || historyError.code === '42883'
      return NextResponse.json(
        {
          error: missing
            ? 'Renaming needs a one-time database update. Run scripts/2026-12-06-rename-staff.sql in Supabase, then try again.'
            : 'Could not update past feedback, so nothing was changed. Please try again.',
        },
        { status: missing ? 501 : 500 }
      )
    }
  }

  if (renamed) {
    await supabase.from('roster_log').insert({ name: `${existing.name} -> ${newName}`, role_group: newGroup, action: 'renamed' })
    await logActivity(session, 'roster.rename', newName, { from: existing.name, roleGroup: newGroup })
  }
  if (moved) {
    await supabase.from('roster_log').insert({ name: newName, role_group: newGroup, action: `moved from ${existing.role_group}` })
    await logActivity(session, 'roster.move', newName, { from: existing.role_group, to: newGroup })
  }

  return NextResponse.json({ success: true })
}
