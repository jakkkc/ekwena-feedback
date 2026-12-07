'use client'

import { useState } from 'react'
import { fmtDate } from '@/lib/time'
import { highlight, themeReport } from '@/lib/themes'
import { GOOD, LOW, MID } from '@/lib/palette'
import { themeTip } from '@/lib/tips'
import { Hint } from './Tip'

export type ThemeComment = {
  id: string
  place: string
  comment: string
  rating: number
  npsScore: number | null
  unhappy: boolean
  createdAt: string
}

export type ThemeResult = {
  withComments: number
  matched: number
  themes: { key: string; label: string; mentions: number; unhappy: number; latest: ThemeComment[] }[]
}

// One row per theme: mentions, the change from the period before, and unhappy against happy
// guests. Tapping a row shows its newest comments with the matching words highlighted.
export function CommentThemes({ result, previous }: { result: ThemeResult; previous?: ThemeResult }) {
  const [open, setOpen] = useState<string[]>([])
  if (!result.withComments) return <p className="text-brown-light text-sm font-body">No written comments in this period.</p>

  const { rows, summary } = themeReport(result, previous?.themes)
  const max = Math.max(...rows.map((t) => t.mentions), 1)
  return (
    <>
      <p className="text-sm text-brown-light font-body mb-3">{summary}</p>
      {rows.length === 0 ? (
        <p className="text-brown-light text-sm font-body">No comments in this period matched a theme.</p>
      ) : (
        <div className="flex flex-col divide-y divide-beige">
          <div aria-hidden className="flex gap-3 pb-1 text-[11px] font-body text-brown-light">
            <span className="w-28 shrink-0">Theme</span>
            <span className="w-24 shrink-0">Mentions</span>
            <span className="flex-1">Unhappy · happy</span>
          </div>
          {rows.map((t) => {
            const happy = t.mentions - t.unhappy
            const isOpen = open.includes(t.key)
            const change = t.before == null ? null : t.mentions - t.before
            return (
              <div key={t.key}>
                <Hint
                  as="button"
                  tip={themeTip(t)}
                  disabled={!t.mentions}
                  aria-expanded={isOpen}
                  onClick={() => setOpen((cur) => (isOpen ? cur.filter((k) => k !== t.key) : [...cur, t.key]))}
                  className="w-full flex items-center gap-3 py-2.5 text-left font-body hover:bg-beige-light transition disabled:hover:bg-transparent"
                >
                  <span className="w-28 shrink-0 text-sm text-brown">{t.label}</span>
                  <span className="w-24 shrink-0 text-sm text-brown">
                    <span className="font-semibold">{t.mentions}</span>
                    {change != null && (
                      <span className="block text-[11px] text-brown-light">
                        {change === 0 ? 'same as before' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)} vs before`}
                      </span>
                    )}
                  </span>
                  <span className="flex-1 flex items-center gap-2">
                    <span className="flex-1 flex h-3 rounded-full overflow-hidden bg-beige-light">
                      <span style={{ width: `${(t.unhappy / max) * 100}%`, background: LOW }} />
                      <span style={{ width: `${(happy / max) * 100}%`, background: GOOD }} />
                    </span>
                    <span className="shrink-0 text-xs text-brown-light" aria-label={`${t.unhappy} unhappy, ${happy} happy`}>
                      {t.unhappy} · {happy}
                    </span>
                  </span>
                </Hint>
                {isOpen && (
                  <div className="flex flex-col gap-2 pb-3">
                    {t.latest.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-beige p-3 font-body border-l-4"
                        style={{ borderLeftColor: c.unhappy ? LOW : GOOD }}
                      >
                        <p className="text-xs text-brown-light mb-1">
                          {fmtDate(c.createdAt, { month: 'short', day: 'numeric' })} · {c.place} · {c.rating}★
                          {c.npsScore != null && ` · recommend ${c.npsScore}/10`}
                          {c.unhappy && ' · unhappy'}
                        </p>
                        <p className="text-sm text-brown">
                          {highlight(c.comment, t.key).map((piece, i) =>
                            piece.hit ? (
                              <mark key={i} className="text-brown rounded px-0.5" style={{ background: MID }}>{piece.text}</mark>
                            ) : (
                              <span key={i}>{piece.text}</span>
                            )
                          )}
                        </p>
                      </div>
                    ))}
                    {t.mentions > t.latest.length && (
                      <p className="text-xs text-brown-light font-body">Showing the newest {t.latest.length} of {t.mentions}.</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
