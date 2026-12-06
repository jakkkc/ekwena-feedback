import type { SupabaseClient } from '@supabase/supabase-js'
import { canonicalise, cleanNames, splitStaff } from '@/lib/staffNames'

// Works out the individual staff named on a submission. Accepts an array
// (served_by_list) or the old comma-joined text (served_by), and uses the
// roster's spelling where the name matches.
export async function resolveStaff(
  supabase: SupabaseClient,
  list: unknown,
  joined: unknown
): Promise<{ served_by: string | null; served_by_list: string[] }> {
  let names: string[] = []
  if (Array.isArray(list)) names = cleanNames(list)
  else if (typeof joined === 'string') names = splitStaff(joined)

  if (names.length > 0) {
    const { data } = await supabase.from('roster').select('name').eq('active', true)
    names = canonicalise(names, (data || []).map((r: { name: string }) => r.name))
  }
  return { served_by: names.length ? names.join(', ') : null, served_by_list: names }
}

// Inserts a feedback row. If the database has not had the served_by_list column
// added yet, saves without it so guests never lose a submission.
export async function insertFeedback(supabase: SupabaseClient, row: Record<string, unknown>) {
  const res = await supabase.from('feedback').insert(row)
  const code = res.error?.code
  if (res.error && (code === '42703' || code === 'PGRST204') && 'served_by_list' in row) {
    const { served_by_list: _unused, ...rest } = row
    void _unused
    return await supabase.from('feedback').insert(rest)
  }
  return res
}
