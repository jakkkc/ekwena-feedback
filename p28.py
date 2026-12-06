def patch(p, pairs):
    s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        assert s.count(old) == 1, (p, s.count(old), old[:70])
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s)

patch('app/dashboard/settings/StaffSettingsClient.tsx', [
    ("import { RulesManager } from '../RulesManager'\n",
     "import { RulesManager } from '../RulesManager'\nimport { ActivityLog } from '../ActivityLog'\n"),
    ("            { key: 'rules', label: 'Rules' },\n",
     "            { key: 'rules', label: 'Rules' },\n            { key: 'activity', label: 'Activity' },\n"),
    ("        {tab === 'rules' && <RulesManager />}\n",
     "        {tab === 'rules' && <RulesManager />}\n        {tab === 'activity' && <ActivityLog />}\n"),
])

p = 'app/api/feedback/[id]/resolve/route.ts'
s = open(p, encoding='utf-8').read()

def swap(old, new):
    global s
    assert s.count(old) == 1, (s.count(old), old[:70])
    s = s.replace(old, new)

swap("import { getSession } from '@/lib/session'\n",
     "import { getSession } from '@/lib/session'\nimport { logActivity } from '@/lib/activity'\n")
swap("      resolution_note: note,\n    })\n    .eq('id', id)\n    .select('id')\n",
     "      resolution_note: note,\n    })\n    .eq('id', id)\n    .select('id, bill_number, group_name')\n")
swap(".update({ resolved_at: null, resolved_by: null, resolution_note: null })\n    .eq('id', id)\n    .select('id')\n",
     ".update({ resolved_at: null, resolved_by: null, resolution_note: null })\n    .eq('id', id)\n    .select('id, bill_number, group_name')\n")

END = "  if (!data) return NextResponse.json({ error: 'Feedback not found' }, { status: 404 })\n  return NextResponse.json({ success: true })\n"
parts = s.split(END)
assert len(parts) == 3, len(parts)
LABEL = ("  const d = data as { bill_number?: string | null; group_name?: string | null }\n"
         "  const label = d.group_name || (d.bill_number ? 'Bill ' + d.bill_number : 'a response')\n")
s = (parts[0] + END.replace("  return NextResponse", LABEL + "  await logActivity(session, 'feedback.resolve', label, { feedbackId: id, note })\n  return NextResponse")
     + parts[1] + END.replace("  return NextResponse", LABEL + "  await logActivity(session, 'feedback.reopen', label, { feedbackId: id })\n  return NextResponse")
     + parts[2])
open(p, 'w', encoding='utf-8').write(s)
print('activity tab wired OK')
