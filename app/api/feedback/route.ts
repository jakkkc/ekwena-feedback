import { readJson } from '@/lib/readJson'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { getSession } from '@/lib/session'
import { usesGroupName, MAX_RESPONSES_PER_BILL } from '@/lib/venues'
import { insertFeedback, resolveStaff } from '@/lib/feedbackInsert'
import { sanitizeCapturedAt } from '@/lib/time'
import { getSettings } from '@/lib/settings'
import { billResponseCount, effectiveBillLimit } from '@/lib/billLimit'

const HOW_HEARD_OPTIONS = ['online', 'referral', 'repeat_guest', 'other']

function isValidOptionalRating(value: unknown, min: number, max: number) {
  if (value === undefined || value === null) return true
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

export async function POST(req: NextRequest) {
  const session = await getSession()

  if (!session || session.role !== 'waiter' || !session.branch) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await readJson(req)
  const {
    bill_number,
    food_rating,
    service_rating,
    ambiance_rating,
    hostess_rating,
    cleanliness_rating,
    value_rating,
    wait_time_rating,
    wifi_rating,
    nps_score,
    how_heard,
    how_heard_other,
    served_by,
    served_by_list,
    comment,
    guest_name,
    guest_phone,
    submission_id,
    group_name,
    captured_at,
  } = body

  const grouped = usesGroupName(session.outlet)

  if (!grouped && (!bill_number || !/^\d+$/.test(bill_number))) {
    return NextResponse.json({ error: 'A valid bill number (numbers only) is required' }, { status: 400 })
  }

  const coreValid = [food_rating, service_rating, ambiance_rating].every(
    (r) => Number.isInteger(r) && r >= 1 && r <= 5
  )
  if (!coreValid) {
    return NextResponse.json({ error: 'Food Quality, Quality of Service, and General Ambiance are required' }, { status: 400 })
  }

  if (
    !isValidOptionalRating(hostess_rating, 1, 5) ||
    !isValidOptionalRating(cleanliness_rating, 1, 5) ||
    !isValidOptionalRating(value_rating, 1, 5) ||
    !isValidOptionalRating(wait_time_rating, 1, 5) ||
    !isValidOptionalRating(wifi_rating, 1, 5) ||
    !isValidOptionalRating(nps_score, 0, 10)
  ) {
    return NextResponse.json({ error: 'Optional ratings are out of range' }, { status: 400 })
  }

  if (!how_heard || !HOW_HEARD_OPTIONS.includes(how_heard)) {
    return NextResponse.json({ error: 'Please select how you heard about us' }, { status: 400 })
  }

  const submissionId =
    typeof submission_id === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(submission_id) ? submission_id : null

  const supabase = createServiceClient()

  let groupName: string | null = null
  if (grouped) {
    const wanted = typeof group_name === 'string' ? group_name.trim().toLowerCase() : ''
    const { data: groups } = await supabase.from('event_groups').select('name').eq('active', true).eq('branch', session.branch)
    const match = (groups || []).find((g) => g.name.toLowerCase() === wanted)
    if (!match) {
      return NextResponse.json({ error: 'Please select a valid group' }, { status: 400 })
    }
    groupName = match.name
  }

  // A retry of something already saved is a success, even if the bill is now full.
  if (submissionId) {
    const { data: already } = await supabase
      .from('feedback')
      .select('id')
      .eq('submission_id', submissionId)
      .maybeSingle()
    if (already) return NextResponse.json({ success: true, duplicate: true })
  }

  // The "Responses per bill" rule, enforced here as well as in the check-bill pre-check.
  if (!grouped) {
    const used = await billResponseCount(supabase, String(bill_number))
    if (used !== null && used >= effectiveBillLimit(await getSettings())) {
      return NextResponse.json({ error: 'This bill has reached the maximum number of responses.' }, { status: 409 })
    }
  }

  const staff = await resolveStaff(supabase, served_by_list, served_by)
  const capturedAt = sanitizeCapturedAt(captured_at)

  const { error } = await insertFeedback(supabase, {
    bill_number: grouped ? null : bill_number,
    group_name: groupName,
    branch: session.branch,
    outlet: session.outlet || null,
    collected_by: session.collectedBy || null,
    submitted_by_staff_id: session.staffId,
    food_rating,
    service_rating,
    ambiance_rating,
    hostess_rating: hostess_rating || null,
    cleanliness_rating: cleanliness_rating || null,
    value_rating: value_rating || null,
    wait_time_rating: wait_time_rating || null,
    wifi_rating: wifi_rating || null,
    nps_score: nps_score ?? null,
    how_heard,
    how_heard_other: how_heard === 'other' ? (how_heard_other || null) : null,
    served_by: staff.served_by,
    served_by_list: staff.served_by_list,
    comment: comment || null,
    guest_name: guest_name || null,
    guest_phone: guest_phone || null,
    submission_id: submissionId,
    // Only present for responses that waited on the tablet; otherwise the database's now() applies.
    ...(capturedAt ? { created_at: capturedAt } : {}),
  })

  if (error) {
    if (error.code === '23505') {
      // A retry of something we already saved: treat as success, not a duplicate.
      if (submissionId) {
        const { data: existing } = await supabase
          .from('feedback')
          .select('id')
          .eq('submission_id', submissionId)
          .maybeSingle()
        if (existing) return NextResponse.json({ success: true, duplicate: true })
      }
      return NextResponse.json(
        { error: 'This bill number has already been used. Please check the receipt.' },
        { status: 409 }
      )
    }
    if (error.message.includes('bill_limit_reached')) {
      return NextResponse.json(
        { error: 'This bill has reached the maximum number of responses.' },
        { status: 409 }
      )
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
