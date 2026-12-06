// Settings shape and defaults. No server code here, so the dashboard can import it too.

export type AppSettings = {
  attention_rating_max: number
  attention_nps_enabled: boolean
  attention_nps_max: number
  attention_categories: string[]
  max_responses_per_bill: number
  rate_limit_max: number
  rate_limit_group_max: number
  rate_limit_window_minutes: number
}

export const DEFAULT_SETTINGS: AppSettings = {
  attention_rating_max: 2,
  attention_nps_enabled: true,
  attention_nps_max: 6,
  attention_categories: ['food', 'service', 'ambiance', 'hostess', 'cleanliness', 'value', 'wait_time'],
  max_responses_per_bill: 7,
  rate_limit_max: 20,
  rate_limit_group_max: 200,
  rate_limit_window_minutes: 10,
}

