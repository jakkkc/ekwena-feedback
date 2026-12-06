def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        assert s.count(old) == 1, (p, s.count(old), old[:70])
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)

IMP_OLD = "import { getSession } from '@/lib/session'\n"
IMP_NEW = IMP_OLD + "import { logActivity } from '@/lib/activity'\n"
NOAUTH = "  if (!(await requireManager())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })\n"
GETSESS = "  const session = await requireManager()\n  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })\n"

patch('app/api/roster/route.ts', [
    (IMP_OLD, IMP_NEW),
    ("  await supabase.from('roster_log').insert({ name: name.trim(), role_group: roleGroup, action: 'added' })\n",
     "  await supabase.from('roster_log').insert({ name: name.trim(), role_group: roleGroup, action: 'added' })\n"
     "  await logActivity(session, 'roster.add', name.trim(), { roleGroup })\n"),
])

patch('app/api/roster/[id]/route.ts', [
    (IMP_OLD, IMP_NEW),
    ("      .insert({ name: existing.name, role_group: existing.role_group, action: 'removed' })\n",
     "      .insert({ name: existing.name, role_group: existing.role_group, action: 'removed' })\n"
     "    await logActivity(session, 'roster.remove', existing.name, { roleGroup: existing.role_group })\n"),
])

patch('app/api/groups/route.ts', [
    (IMP_OLD, IMP_NEW),
    ("export async function POST(req: Request) {\n" + NOAUTH,
     "export async function POST(req: Request) {\n" + GETSESS),
    ("  return NextResponse.json({ success: true })\n}\n",
     "  await logActivity(session, 'group.add', name, { branch })\n  return NextResponse.json({ success: true })\n}\n"),
])

HDR = "{ params }: { params: Promise<{ id: string }> }) {\n"
patch('app/api/groups/[id]/route.ts', [
    (IMP_OLD, IMP_NEW),
    ("export async function PATCH(req: Request, " + HDR + NOAUTH,
     "export async function PATCH(req: Request, " + HDR + GETSESS),
    ("export async function DELETE(_req: Request, " + HDR + NOAUTH,
     "export async function DELETE(_req: Request, " + HDR + GETSESS),
    ("  const { error } = await supabase.from('event_groups').update({ active: body.active }).eq('id', id)\n"
     "  if (error) return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })\n",
     "  const { data: g } = await supabase.from('event_groups').select('name, branch').eq('id', id).maybeSingle()\n"
     "  const { error } = await supabase.from('event_groups').update({ active: body.active }).eq('id', id)\n"
     "  if (error) return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 })\n"
     "  await logActivity(session, body.active ? 'group.restore' : 'group.archive', g?.name ?? id, { branch: g?.branch ?? null })\n"),
    ("  const { error } = await supabase.from('event_groups').delete().eq('id', id)\n"
     "  if (error) return NextResponse.json({ error: 'Could not delete. Please try again.' }, { status: 500 })\n",
     "  const { data: g } = await supabase.from('event_groups').select('name, branch').eq('id', id).maybeSingle()\n"
     "  const { error } = await supabase.from('event_groups').delete().eq('id', id)\n"
     "  if (error) return NextResponse.json({ error: 'Could not delete. Please try again.' }, { status: 500 })\n"
     "  await logActivity(session, 'group.delete', g?.name ?? id, { branch: g?.branch ?? null })\n"),
])

patch('app/dashboard/ActivityLog.tsx', [
    ("    case 'feedback.reopen': return `Reopened feedback: ${t}`\n",
     "    case 'feedback.reopen': return `Reopened feedback: ${t}`\n"
     "    case 'roster.add': return `Added ${t} to the team`\n"
     "    case 'roster.remove': return `Removed ${t} from the team`\n"
     "    case 'group.add': return `Created event group ${t}`\n"
     "    case 'group.archive': return `Archived event group ${t}`\n"
     "    case 'group.restore': return `Restored event group ${t}`\n"
     "    case 'group.delete': return `Deleted event group ${t}`\n"),
])
print('activity logging OK')
