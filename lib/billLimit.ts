import type { SupabaseClient } from '@supabase/supabase-js'
import { MAX_RESPONSES_PER_BILL } from '@/lib/venues'

// How many responses one bill may have. This is the "Responses per bill" rule, but never more than
// the database's own hard ceiling (MAX_RESPONSES_PER_BILL), which it enforces on every insert.
export function effectiveBillLimit(cfg: { max_responses_per_bill: number }): number {
  return Math.max(1, Math.min(cfg.max_responses_per_bill, MAX_RESPONSES_PER_BILL))
}

// How many responses a bill already has. Returns null if it could not be counted.
export async function billResponseCount(supabase: SupabaseClient, bill: string): Promise<number | null> {
  const { count, error } = await supabase
    .from('feedback')
    .select('id', { count: 'exact', head: true })
    .eq('bill_number', bill)
  return error ? null : (count ?? 0)
}
