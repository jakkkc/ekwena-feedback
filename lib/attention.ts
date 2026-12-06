import type { AppSettings } from '@/lib/settingsDefaults'

// The "needs attention" rule, in one place. The dashboard counts, the Feedback page, the
// Compare tab and the Needs attention list all use it, so the numbers always agree.
export type AttentionRules = Pick<
  AppSettings,
  'attention_rating_max' | 'attention_nps_enabled' | 'attention_nps_max' | 'attention_categories'
>

export type AttentionRow = {
  food_rating: number
  service_rating: number
  ambiance_rating: number
  hostess_rating?: number | null
  cleanliness_rating?: number | null
  value_rating?: number | null
  wait_time_rating?: number | null
  wifi_rating?: number | null
  nps_score?: number | null
}

export function isFlagged(r: AttentionRow, rules: AttentionRules): boolean {
  const has = (k: string) => rules.attention_categories.includes(k)
  const checked: (number | null | undefined)[] = []
  if (has('food')) checked.push(r.food_rating)
  if (has('service')) checked.push(r.service_rating)
  if (has('ambiance')) checked.push(r.ambiance_rating)
  if (has('hostess')) checked.push(r.hostess_rating)
  if (has('cleanliness')) checked.push(r.cleanliness_rating)
  if (has('value')) checked.push(r.value_rating)
  if (has('wait_time')) checked.push(r.wait_time_rating)
  if (has('wifi')) checked.push(r.wifi_rating)
  const ratingLow = checked.some((v) => v != null && v <= rules.attention_rating_max)
  const npsLow = rules.attention_nps_enabled && r.nps_score != null && r.nps_score <= rules.attention_nps_max
  return ratingLow || npsLow
}
