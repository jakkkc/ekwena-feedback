import { createServiceClient } from '@/lib/supabase/server'
import { DEFAULT_SETTINGS, type AppSettings } from '@/lib/settingsDefaults'

export { DEFAULT_SETTINGS, type AppSettings } from '@/lib/settingsDefaults'

// Reads every setting, falling back to the defaults above if anything goes wrong.
export async function getSettings(): Promise<AppSettings> {
  try {
    const supabase = createServiceClient()
    const { data } = await supabase.from('app_settings').select('key, value')
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS }
    for (const row of data || []) {
      if (row.key in DEFAULT_SETTINGS) out[row.key] = row.value
    }
    return out as AppSettings
  } catch {
    return DEFAULT_SETTINGS
  }
}
