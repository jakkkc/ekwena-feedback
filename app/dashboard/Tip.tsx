'use client'

import { createElement, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { TipData } from '@/lib/tips'

// The one hover card used across the dashboard.
export function TipCard({ title, rows, note }: TipData) {
  return (
    <div className="w-max max-w-[260px] rounded-2xl border border-beige bg-cream px-3.5 py-3 text-left font-body text-brown shadow-lg">
      <p className="text-sm font-semibold leading-snug">{title}</p>
      {rows && rows.length > 0 && (
        <div className="mt-2 flex flex-col gap-1">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-5 text-xs">
              <span className="flex items-center gap-1.5 text-brown-light">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: r.color ?? 'transparent' }} />
                {r.label}
              </span>
              <span className="font-semibold tabular-nums whitespace-nowrap">{r.value}</span>
            </div>
          ))}
        </div>
      )}
      {note && <p className="mt-2 border-t border-beige pt-2 text-xs leading-relaxed text-brown-light">{note}</p>}
    </div>
  )
}

// Props for a Recharts <Tooltip>, so charts show the same card.
export function chartTip<T>(build: (point: T) => TipData) {
  return {
    content: ({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> }) =>
      active && payload?.length ? <TipCard {...build(payload[0].payload as T)} /> : null,
    cursor: { fill: 'rgba(191, 107, 52, 0.08)' },
    wrapperStyle: { outline: 'none', zIndex: 40 },
  }
}

type Place = { left: number; top?: number; bottom?: number }

const WIDTH = 260

// Any element with the hover card: shown on mouse over and keyboard focus, and on a tap where the
// element does nothing else. `as` is the element to draw, so no extra wrapper is added.
export function Hint({
  tip,
  as = 'div',
  focusable = true,
  children,
  ...rest
}: {
  tip: TipData
  as?: 'div' | 'span' | 'a' | 'button' | 'tr'
  focusable?: boolean
  children?: React.ReactNode
} & Omit<React.ButtonHTMLAttributes<HTMLElement> & React.AnchorHTMLAttributes<HTMLElement>, 'type'>) {
  const [place, setPlace] = useState<Place | null>(null)
  const ref = useRef<HTMLElement>(null)
  const id = useId()
  const acts = as === 'a' || as === 'button'

  const show = useCallback(() => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const width = Math.min(WIDTH, window.innerWidth - 16)
    const left = Math.max(8, Math.min(box.left + box.width / 2 - width / 2, window.innerWidth - width - 8))
    // Above the element when there is not enough room underneath.
    setPlace(
      window.innerHeight - box.bottom < 220 && box.top > window.innerHeight - box.bottom
        ? { left, bottom: window.innerHeight - box.top + 8 }
        : { left, top: box.bottom + 8 }
    )
  }, [])
  const hide = useCallback(() => setPlace(null), [])

  useEffect(() => {
    if (!place) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && hide()
    window.addEventListener('scroll', hide, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [place, hide])

  return (
    <>
      {createElement(
        as,
        {
          ...rest,
          ref,
          ...(as === 'button' ? { type: 'button' } : {}),
          ...(!acts && focusable ? { tabIndex: 0 } : {}),
          'aria-describedby': place ? id : undefined,
          onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && show(),
          onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && hide(),
          onPointerUp: (e: React.PointerEvent) => !acts && focusable && e.pointerType !== 'mouse' && (place ? hide() : show()),
          onFocus: (e: React.FocusEvent<HTMLElement>) => e.target.matches(':focus-visible') && show(),
          onBlur: hide,
        },
        children
      )}
      {place &&
        createPortal(
          <div id={id} role="tooltip" data-html2canvas-ignore className="pointer-events-none fixed z-50 flex justify-center" style={{ ...place, width: `min(${WIDTH}px, calc(100vw - 16px))` }}>
            <TipCard {...tip} />
          </div>,
          document.body
        )}
    </>
  )
}
