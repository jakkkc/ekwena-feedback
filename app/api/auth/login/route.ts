import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { createServiceClient } from '@/lib/supabase/server'
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/session'
import { clearFailedLogins, loginClientHash, lockoutMinutes, recordFailedLogin } from '@/lib/loginLimit'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  const { pin, outlet, collectedBy } = body || {}

  if (!pin || typeof pin !== 'string' || pin.length > 20) {
    return NextResponse.json({ error: 'PIN is required' }, { status: 400 })
  }

  const clientHash = loginClientHash(req)
  const locked = await lockoutMinutes(clientHash)
  if (locked > 0) {
    return NextResponse.json(
      { error: `Too many wrong PINs. Try again in ${locked} minute${locked === 1 ? '' : 's'}.` },
      { status: 429 }
    )
  }

  const supabase = createServiceClient()
  const { data: staffList, error } = await supabase.from('staff').select('*').eq('active', true)

  if (error || !staffList) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }

  let matched = null
  for (const staff of staffList) {
    const isMatch = await bcrypt.compare(pin, staff.pin_hash)
    if (isMatch) {
      matched = staff
      break
    }
  }

  if (!matched) {
    await recordFailedLogin(clientHash)
    return NextResponse.json({ error: 'Invalid PIN' }, { status: 401 })
  }

  await clearFailedLogins(clientHash)

  // Waiters must pick an outlet + confirm who's collecting before we start a session
  if (matched.role === 'waiter' && (!outlet || !collectedBy)) {
    return NextResponse.json({ needsDetails: true, role: 'waiter' })
  }

  const token = await createSessionToken({
    staffId: matched.id,
    name: matched.name,
    role: matched.role,
    branch: matched.branch,
    outlet: matched.role === 'waiter' ? outlet : null,
    collectedBy: matched.role === 'waiter' ? collectedBy : null,
  })

  const response = NextResponse.json({
    role: matched.role,
    branch: matched.branch,
    name: matched.name,
  })

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
  })

  return response
}
