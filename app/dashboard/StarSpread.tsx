import { mostLowRatings } from '@/lib/areaStats'
import { STAR_COLORS } from '@/lib/palette'
import type { RatedArea } from '@/lib/trend'
import { starTip } from '@/lib/tips'
import { Hint } from './Tip'

type Spread = { key: RatedArea; label: string; stars: number[] }[]

// One bar per area, split into 1 to 5 stars, with the share written inside each part.
// A bar opens that area's low ratings on the Feedback page.
export function StarSpread({
  spread,
  hrefFor,
}: {
  spread: Spread
  hrefFor: (area: RatedArea) => string
}) {
  const rows = spread
    .map((row) => ({ ...row, total: row.stars.reduce((a, b) => a + b, 0) }))
    .filter((row) => row.total > 0)
  if (!rows.length) return <p className="text-brown-light text-sm font-body">No ratings in this period yet.</p>

  const worst = mostLowRatings(spread)
  return (
    <>
      <p className="text-xs text-brown-light font-body mb-4">
        {worst ? `Most 1-2 star ratings: ${worst.label} (${worst.percent}%). ` : ''}
        Tap a bar to read its low ratings.
      </p>
      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <a key={row.key} href={hrefFor(row.key)} className="flex items-center gap-3 rounded-lg hover:bg-beige-light transition">
            <span className="w-20 shrink-0 text-xs font-body text-brown">{row.label}</span>
            <span
              className="flex-1 flex h-5 rounded-md overflow-hidden"
              role="img"
              aria-label={row.stars.map((n, i) => `${i + 1} star: ${n}`).join(', ')}
            >
              {row.stars.map((n, i) => {
                const percent = (n / row.total) * 100
                return (
                  <Hint
                    as="span"
                    focusable={false}
                    key={i}
                    tip={starTip(row.label, i + 1, n, row.total)}
                    className="flex items-center justify-center overflow-hidden text-[10px] font-body font-semibold"
                    style={{ width: `${percent}%`, background: STAR_COLORS[i].bar, color: STAR_COLORS[i].text }}
                  >
                    {percent >= 10 ? `${Math.round(percent)}%` : ''}
                  </Hint>
                )
              })}
            </span>
          </a>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-4 mt-3 text-xs font-body text-brown">
        {STAR_COLORS.map((c, i) => (
          <span key={c.bar} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.bar }} />
            {i + 1}★
          </span>
        ))}
      </div>
    </>
  )
}
