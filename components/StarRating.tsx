'use client'

import { Star } from 'lucide-react'

// One question with five tappable stars. Used by the waiter form and the guest QR form.
// Each star is a full-size touch target, spread across the width of the card.
export function StarRating({
  label,
  hint,
  optional,
  value,
  onChange,
}: {
  label: string
  hint?: string
  optional?: boolean
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex flex-col gap-1" role="group" aria-label={label}>
      <div>
        <span className="font-body text-brown text-sm font-semibold">
          {label}
          {optional && <span className="text-brown-light font-normal"> (optional)</span>}
        </span>
        {hint && <p className="font-body text-brown-light text-xs">{hint}</p>}
      </div>
      <div className="flex justify-between gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`${star} star${star > 1 ? 's' : ''} for ${label}`}
            aria-pressed={value === star}
            onClick={() => onChange(star)}
            className="flex-1 min-h-11 flex items-center justify-center rounded-xl active:bg-beige/60 transition"
          >
            <Star
              size={34}
              className={star <= value ? 'fill-orange text-orange' : 'text-brown-light/40'}
              strokeWidth={1.5}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
