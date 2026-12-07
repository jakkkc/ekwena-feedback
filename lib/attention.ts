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

// What made a response need attention, in words. Empty when nothing did.
export function flagReasons(r: AttentionRow, rules: AttentionRules): string[] {
  const areas: [string, string, number | null | undefined][] = [
    ['food', 'Food', r.food_rating],
    ['service', 'Service', r.service_rating],
    ['ambiance', 'General Ambiance', r.ambiance_rating],
    ['hostess', 'Hostess', r.hostess_rating],
    ['cleanliness', 'Ambiance & Cleanliness', r.cleanliness_rating],
    ['value', 'Menu Variety', r.value_rating],
    ['wait_time', 'Beverage', r.wait_time_rating],
    ['wifi', 'Wifi', r.wifi_rating],
  ]
  const reasons = areas
    .filter(([key, , v]) => rules.attention_categories.includes(key) && v != null && v <= rules.attention_rating_max)
    .map(([, label, v]) => `${label}: ${v} ${v === 1 ? 'star' : 'stars'}`)
  if (rules.attention_nps_enabled && r.nps_score != null && r.nps_score <= rules.attention_nps_max) {
    reasons.push(`Recommend score: ${r.nps_score} out of 10`)
  }
  return reasons
}

export function isFlagged(r: AttentionRow, rules: AttentionRules): boolean {
  return flagReasons(r, rules).length > 0
}
