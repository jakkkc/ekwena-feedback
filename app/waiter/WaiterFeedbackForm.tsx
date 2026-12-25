'use client'

import { useEffect, useState } from 'react'
import { usesGroupName, MAX_RESPONSES_PER_BILL } from '@/lib/venues'
import { useRouter } from 'next/navigation'
import { Logo } from '@/components/Logo'
import { StarRating } from '@/components/StarRating'
import { OccasionGreeting, OccasionStrip, useOccasion } from '@/components/Occasion'
import QRCode from 'qrcode'
import { GOOGLE_REVIEW_LINKS, isBranch } from '@/lib/venues'
import { OfflineQueueBar } from './OfflineQueueBar'
import { queuedBillCount, loadRosterCache, saveRosterCache, submitOrQueue } from '@/lib/offlineQueue'

const HOW_HEARD_OPTIONS: { value: string; label: string }[] = [
  { value: 'online', label: 'Online (Google, Instagram, Facebook)' },
  { value: 'referral', label: 'Referral (Friend or Family)' },
  { value: 'repeat_guest', label: 'Repeat Guest' },
  { value: 'other', label: 'Other' },
]

type RosterGroup = { group: string; names: string[] }

export function WaiterFeedbackForm({
  branchName,
  outletName,
  collectedByName,
  branchKey,
  outletKey,
}: {
  branchName: string
  outletName: string
  collectedByName: string
  branchKey: string | null
  outletKey: string | null
}) {
  const TOTAL_STEPS = 5
  const [phase, setPhase] = useState<'form' | 'thankyou'>('form')
  const occasion = useOccasion()
  const reviewLink = branchKey && isBranch(branchKey) ? GOOGLE_REVIEW_LINKS[branchKey] : null
  const [reviewQr, setReviewQr] = useState('')
  useEffect(() => {
    if (!reviewLink) return
    QRCode.toDataURL(reviewLink, { margin: 1, width: 300, color: { dark: '#3E2723', light: '#FFFFFF' } })
      .then(setReviewQr)
      .catch(() => setReviewQr(''))
  }, [reviewLink])
  const [step, setStep] = useState(1)
  const [roster, setRoster] = useState<RosterGroup[]>([])

  const [billNumber, setBillNumber] = useState('')
  const grouped = usesGroupName(outletKey)
  const [groupName, setGroupName] = useState('')
  const [groupOptions, setGroupOptions] = useState<string[]>([])
  useEffect(() => {
    if (!grouped) return
    const KEY = `fb_groups_cache_v1_${branchKey}`
    fetch(`/api/public/groups?branch=${branchKey}`)
      .then((r) => {
        // A server error must not replace the saved list with an empty one.
        if (!r.ok) throw new Error('groups failed')
        return r.json()
      })
      .then((d) => {
        if (!Array.isArray(d.groups)) throw new Error('groups missing')
        const list: string[] = d.groups
        setGroupOptions(list)
        try { localStorage.setItem(KEY, JSON.stringify(list)) } catch {}
      })
      .catch(() => {
        try { setGroupOptions(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch {}
      })
  }, [grouped, branchKey])
  const [checkingBill, setCheckingBill] = useState(false)

  const [hostess, setHostess] = useState(0)
  const [beverage, setBeverage] = useState(0)
  const [wifi, setWifi] = useState(0)
  const [foodQuality, setFoodQuality] = useState(0)
  const [menuVariety, setMenuVariety] = useState(0)
  const [service, setService] = useState(0)
  const [generalAmbiance, setGeneralAmbiance] = useState(0)
  const [ambianceCleanliness, setAmbianceCleanliness] = useState(0)

  const [nps, setNps] = useState<number | null>(null)
  const [howHeard, setHowHeard] = useState('')
  const [howHeardOther, setHowHeardOther] = useState('')

  const [servedBy, setServedBy] = useState<string[]>([])

  const [comment, setComment] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestContact, setGuestContact] = useState('')

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()
  const scope = [branchName, outletName, collectedByName].join('|')
  const [queuedNotice, setQueuedNotice] = useState(false)

  useEffect(() => {
    fetch('/api/roster')
      .then((res) => {
        if (!res.ok) throw new Error('roster failed')
        return res.json()
      })
      .then((data) => {
        if (!Array.isArray(data.roster)) throw new Error('roster missing')
        const list = data.roster
        setRoster(list)
        if (list.length > 0) saveRosterCache(list)
      })
      .catch(() => setRoster(loadRosterCache() as RosterGroup[]))
  }, [])

  function resetForm() {
    setStep(1)
    setBillNumber('')
    setGroupName('')
    setHostess(0); setBeverage(0); setWifi(0); setFoodQuality(0); setMenuVariety(0)
    setService(0); setGeneralAmbiance(0); setAmbianceCleanliness(0)
    setNps(null); setHowHeard(''); setHowHeardOther('')
    setServedBy([])
    setComment(''); setGuestName(''); setGuestContact('')
    setError('')
    setQueuedNotice(false)
    setPhase('form')
  }

  function handleStartOver() {
    if (window.confirm('Start over? This will clear everything entered so far for this guest.')) {
      resetForm()
    }
  }

  function toggleServedBy(name: string) {
    setServedBy((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    )
  }

  async function goNext() {
    if (step === 1 && grouped) {
      if (!groupName) {
        setError('Please select the guest group')
        return
      }
      setError('')
      setStep(2)
      return
    }
    if (step === 1) {
      if (!/^\d+$/.test(billNumber)) {
        setError('Please enter a valid bill number (numbers only)')
        return
      }
      const queuedForBill = queuedBillCount(scope, billNumber)
      if (queuedForBill >= MAX_RESPONSES_PER_BILL) {
        setError('This bill already has the maximum number of responses waiting to send on this tablet.')
        return
      }
      setCheckingBill(true)
      setError('')
      try {
        const res = await fetch(`/api/feedback/check-bill?bill_number=${billNumber}`)
        const data = await res.json()
        setCheckingBill(false)
        if (!res.ok) {
          setError(data.error || 'Could not verify bill number')
          return
        }
        const maxBill = data.max ?? MAX_RESPONSES_PER_BILL
        if ((data.used ?? 0) + queuedForBill >= maxBill) {
          setError(`This bill already has the maximum of ${maxBill} responses.`)
          return
        }
      } catch {
        // Offline: let the guest continue. The bill number is checked when it sends.
        setCheckingBill(false)
      }
      setError('')
      setStep(2)
      return
    }

    if (step === 2 && (foodQuality === 0 || service === 0 || generalAmbiance === 0)) {
      setError('Please rate Food Quality, Quality of Service, and General Ambiance to continue')
      return
    }
    if (step === 3 && !howHeard) {
      setError('Please let us know how you heard about us')
      return
    }
    setError('')
    setStep((s) => Math.min(s + 1, TOTAL_STEPS))
  }

  function goBack() {
    setError('')
    setStep((s) => Math.max(s - 1, 1))
  }

  async function handleSubmit() {
    if (!howHeard) {
      setError('Please let us know how you heard about us')
      setStep(3)
      return
    }
    setSubmitting(true)
    setError('')

    const result = await submitOrQueue(scope, {
        bill_number: grouped ? undefined : billNumber,
        group_name: grouped ? groupName : undefined,
        food_rating: foodQuality,
        service_rating: service,
        ambiance_rating: generalAmbiance,
        hostess_rating: hostess || undefined,
        cleanliness_rating: ambianceCleanliness || undefined,
        value_rating: menuVariety || undefined,
        wait_time_rating: beverage || undefined,
        wifi_rating: wifi || undefined,
        nps_score: nps ?? undefined,
        how_heard: howHeard,
        how_heard_other: howHeardOther,
        served_by: servedBy.length > 0 ? servedBy.join(', ') : undefined,
        served_by_list: servedBy.length > 0 ? servedBy : undefined,
        comment,
        guest_name: guestName,
        guest_phone: guestContact,
      })

    setSubmitting(false)

    if (result.result === 'conflict') {
      setError(result.error || 'Something went wrong. Please try again.')
      setStep(1)
      return
    }

    setQueuedNotice(result.result === 'queued')
    setPhase('thankyou')
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    // Forget the saved copy of this page so the next person to use the tablet starts clean.
    try {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('ekwena-pages')).map((k) => caches.delete(k)))
    } catch {}
    router.push('/login')
  }

  if (phase === 'thankyou') {
    return (
      <main className="min-h-screen bg-beige-light flex flex-col items-center justify-center gap-6 p-8 text-center">
        <OccasionStrip occasion={occasion} />
        <Logo size={120} />
        <h1 className="text-3xl font-heading text-brown">Thank You!</h1>
        <p className="text-brown-light max-w-sm">
          We appreciate your feedback and hope you enjoyed your time at Ekwena.
        </p>
        <OccasionGreeting occasion={occasion} variant="thanks" />
        {queuedNotice && (
          <p className="text-xs text-brown-light font-body max-w-sm bg-orange/10 rounded-2xl px-4 py-2">
            No connection right now. This feedback is saved on the tablet and will send automatically.
          </p>
        )}
        {reviewLink && (
          <div className="w-full max-w-sm bg-cream rounded-3xl p-5 shadow-sm flex flex-col items-center gap-3">
            <p className="text-brown font-body text-sm">
              If you have a moment, we would be grateful if you shared your experience on Google. It helps other guests find us.
            </p>
            <a
              href={reviewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-orange text-cream px-6 py-3 rounded-full font-body font-semibold hover:bg-orange-light transition inline-block"
            >
              Leave us a Google Review
            </a>
            {reviewQr && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={reviewQr} alt="QR code to leave a Google review" className="w-36 h-36 rounded-xl bg-white" />
                <p className="text-xs text-brown-light font-body">Or scan with your phone</p>
              </>
            )}
          </div>
        )}
        <button
          onClick={resetForm}
          className="bg-orange text-cream px-8 py-3 rounded-full font-body font-semibold hover:bg-orange-light transition"
        >
          Next Guest
        </button>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-beige-light flex flex-col items-center p-6 gap-6">
      <OccasionStrip occasion={occasion} />
      <div className="w-full max-w-md flex justify-between items-center">
        <div className="text-xs text-brown-light font-body">
          <p>{collectedByName}</p>
          <p className="font-semibold text-brown">{outletName} — {branchName}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleStartOver} className="min-h-10 px-3 rounded-full border border-beige bg-cream text-xs text-brown font-body font-semibold hover:bg-beige-light transition">
            Start Over
          </button>
          <button onClick={handleLogout} className="min-h-10 px-3 rounded-full border border-beige bg-cream text-xs text-brown font-body font-semibold hover:bg-beige-light transition">
            Log Out
          </button>
        </div>
      </div>

      <OfflineQueueBar scope={scope} groupOptions={groupOptions} />

      <Logo size={80} />
      {step === 1 && <OccasionGreeting occasion={occasion} variant="welcome" />}

      <div className="text-center">
        <h1 className="text-2xl font-heading text-brown">How was Ekwena?</h1>
        <p className="text-brown-light text-xs mt-1">Step {step} of {TOTAL_STEPS}</p>
      </div>

      <div className="w-full max-w-md h-1.5 bg-beige rounded-full overflow-hidden">
        <div
          className="h-full bg-orange transition-all"
          style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
        />
      </div>

      <div className="w-full max-w-md flex flex-col gap-5 bg-cream rounded-3xl p-6 shadow-sm">
        {step === 1 && grouped && (
          <>
            <p className="text-center text-brown font-heading text-lg">Group Name</p>
            <p className="text-center text-brown-light text-xs font-body -mt-3">
              Select the group this guest is attending with
            </p>
            <select
              value={groupName}
              onChange={(e) => { setGroupName(e.target.value); setError('') }}
              className="w-full text-center text-xl rounded-2xl border border-beige px-4 py-4 font-heading text-brown bg-white focus:outline-none focus:border-orange"
            >
              <option value="">Select group</option>
              {groupOptions.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </>
        )}

        {step === 1 && !grouped && (
          <>
            <p className="text-center text-brown font-heading text-lg">Bill Number</p>
            <p className="text-center text-brown-light text-xs font-body -mt-3">
              Enter the receipt/bill number for this table before starting
            </p>
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 10234"
              value={billNumber}
              onChange={(e) => { setBillNumber(e.target.value.replace(/\D/g, '')); setError('') }}
              className="w-full text-center text-2xl rounded-2xl border border-beige px-4 py-4 font-heading text-brown placeholder:text-brown-light/40 focus:outline-none focus:border-orange tracking-widest"
            />
          </>
        )}

        {step === 2 && (
          <>
            <p className="text-center text-brown font-heading text-lg">Hospitality & Quality</p>
            <StarRating label="Hostess Reception" hint="Welcome and seating" optional value={hostess} onChange={setHostess} />
            <StarRating label="Beverage Quality" hint="Drinks, taste and service" optional value={beverage} onChange={setBeverage} />
            <StarRating label="Food Quality & Options" hint="Taste, freshness and presentation" value={foodQuality} onChange={setFoodQuality} />
            <StarRating label="Menu Variety & Options" hint="Choice on the menu" optional value={menuVariety} onChange={setMenuVariety} />
            <StarRating label="Quality of Service" hint="Friendliness and speed" value={service} onChange={setService} />
            <StarRating label="General Ambiance" hint="Atmosphere, music and comfort" value={generalAmbiance} onChange={setGeneralAmbiance} />
            <StarRating label="Ambiance & Cleanliness" hint="Tidy tables, floors and washrooms" optional value={ambianceCleanliness} onChange={setAmbianceCleanliness} />
            <StarRating label="Wifi Connectivity" hint="Connection and speed" optional value={wifi} onChange={setWifi} />
          </>
        )}

        {step === 3 && (
          <>
            <div className="flex flex-col items-center gap-3">
              <span className="font-body font-semibold text-brown text-center">
                How likely are you to recommend us? <span className="text-brown-light font-normal text-xs">(optional)</span>
              </span>
              <div className="grid grid-cols-6 gap-2 w-full">
                {Array.from({ length: 11 }, (_, i) => i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNps(n)}
                    className={`aspect-square rounded-xl text-sm font-body font-semibold transition ${
                      nps === n ? 'bg-orange text-cream' : 'bg-beige-light text-brown-light hover:bg-beige'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="flex justify-between w-full text-[10px] text-brown-light font-body px-1">
                <span>Not likely</span>
                <span>Very likely</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-body font-semibold text-brown text-center">How did you hear about us?</span>
              <div className="flex flex-col gap-2">
                {HOW_HEARD_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setHowHeard(opt.value)}
                    className={`text-left px-4 py-2.5 rounded-2xl border font-body text-sm transition ${
                      howHeard === opt.value
                        ? 'bg-orange text-cream border-orange'
                        : 'bg-beige-light text-brown border-beige hover:bg-beige'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {howHeard === 'other' && (
                <input
                  type="text"
                  placeholder="Please specify"
                  value={howHeardOther}
                  onChange={(e) => setHowHeardOther(e.target.value)}
                  className="w-full rounded-full border border-beige px-4 py-2 font-body text-brown placeholder:text-brown-light/60 focus:outline-none focus:border-orange"
                />
              )}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <p className="text-center text-brown font-heading text-lg">Who Served You?</p>
            <p className="text-center text-brown-light text-xs font-body -mt-3">
              Optional — select everyone who helped (you can pick more than one)
            </p>
            <div className="flex flex-col gap-4 max-h-80 overflow-y-auto pr-1">
              {roster.map((group) => (
                <div key={group.group}>
                  <p className="text-xs font-semibold text-orange font-body mb-1.5 uppercase tracking-wide">
                    {group.group}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {group.names.map((name) => {
                      const checked = servedBy.includes(name)
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => toggleServedBy(name)}
                          className={`flex items-center gap-2.5 text-left px-4 py-2.5 rounded-2xl border font-body text-sm transition ${
                            checked
                              ? 'bg-orange text-cream border-orange'
                              : 'bg-beige-light text-brown border-beige hover:bg-beige'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded shrink-0 flex items-center justify-center border-2 ${
                              checked ? 'bg-cream border-cream' : 'border-brown-light'
                            }`}
                          >
                            {checked && <span className="w-2 h-2 bg-orange rounded-sm" />}
                          </span>
                          {name}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
            {servedBy.length > 0 && (
              <p className="text-xs text-brown-light font-body text-center">
                Selected: {servedBy.join(', ')}
              </p>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <p className="text-center text-brown font-heading text-lg">Final Thoughts</p>
            <textarea
              placeholder="What can we improve or keep doing? (optional)"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="w-full rounded-2xl border border-beige p-3 font-body text-brown placeholder:text-brown-light/60 focus:outline-none focus:border-orange resize-none"
            />
            <div className="flex flex-col gap-3">
              <p className="text-xs text-brown-light font-body">
                Optional — leave your details if you&apos;d like us to follow up
              </p>
              <input
                type="text"
                placeholder="Name (optional)"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full rounded-full border border-beige px-4 py-2 font-body text-brown placeholder:text-brown-light/60 focus:outline-none focus:border-orange"
              />
              <input
                type="text"
                placeholder="Phone or Email (optional)"
                value={guestContact}
                onChange={(e) => setGuestContact(e.target.value)}
                className="w-full rounded-full border border-beige px-4 py-2 font-body text-brown placeholder:text-brown-light/60 focus:outline-none focus:border-orange"
              />
            </div>
          </>
        )}

        {error && <p className="text-sm text-red-700 text-center">{error}</p>}

        <div className="flex gap-3 mt-2">
          {step > 1 && (
            <button
              onClick={goBack}
              disabled={submitting || checkingBill}
              className="flex-1 bg-beige-light text-brown-light px-6 py-3 rounded-full font-body font-semibold hover:bg-beige transition disabled:opacity-50"
            >
              Back
            </button>
          )}
          {step < TOTAL_STEPS ? (
            <button
              onClick={goNext}
              disabled={checkingBill}
              className="flex-1 bg-orange text-cream px-6 py-3 rounded-full font-body font-semibold hover:bg-orange-light transition disabled:opacity-50"
            >
              {checkingBill ? 'Checking...' : 'Next'}
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 bg-orange text-cream px-6 py-3 rounded-full font-body font-semibold hover:bg-orange-light transition disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Feedback'}
            </button>
          )}
        </div>
      </div>
    </main>
  )
}