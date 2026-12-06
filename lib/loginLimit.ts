import { createHash } from 'crypto'
import { createServiceClient } from '@/lib/supabase/server'

// PINs are only 4-6 digits, so guessing has to be slowed down.
// Failed attempts are stored per connection; too many in the window locks that connection out.
export const MAX_FAILED_LOGINS = 8
export const LOGIN_WINDOW_MINUTES = 15

export function loginClientHash(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  return createHash('sha256')
    .update(ip + (process.env.SESSION_SECRET || ''))
    .digest('hex')
}

// Returns how many minutes remain if this connection is locked out, otherwise 0.
// If the table is missing or Supabase is down, lets the attempt through (never locks everyone out).
export async function lockoutMinutes(hash: string): Promise<number> {
  try {
    const supabase = createServiceClient()
    const since = new Date(Date.now() - LOGIN_WINDOW_MINUTES * 60 * 1000).toISOString()
    const { data, error } = await supabase
      .from('login_attempts')
      .select('created_at')
      .eq('client_hash', hash)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
    if (error || !data || data.length < MAX_FAILED_LOGINS) return 0
    const oldest = new Date(data[data.length - MAX_FAILED_LOGINS].created_at).getTime()
    const freeAt = oldest + LOGIN_WINDOW_MINUTES * 60 * 1000
    return Math.max(1, Math.ceil((freeAt - Date.now()) / 60000))
  } catch {
    return 0
  }
}

export async function recordFailedLogin(hash: string) {
  try {
    await createServiceClient().from('login_attempts').insert({ client_hash: hash })
  } catch {}
}

export async function clearFailedLogins(hash: string) {
  try {
    await createServiceClient().from('login_attempts').delete().eq('client_hash', hash)
  } catch {}
}
